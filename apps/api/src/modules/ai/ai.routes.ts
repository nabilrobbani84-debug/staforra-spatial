import { Router } from 'express';
import { z } from 'zod';
import { env } from '../../config/env.js';
import { prisma } from '../../lib/prisma.js';
import { requireAuth, requirePermission } from '../../middleware/auth.js';
import { asyncHandler } from '../../middleware/errorHandler.js';
import { startOfIsoWeekUtc } from '../capacity/capacity.engine.js';

export const aiRouter = Router();

aiRouter.use(requireAuth);

const querySchema = z.object({
  prompt: z.string().trim().min(2).max(1000),
});

function getLlmProviderStatus() {
  if (env.GEMINI_API_KEY && env.GEMINI_API_KEY.trim().length > 5) {
    return { configured: true, provider: 'GEMINI' as const, model: env.GEMINI_MODEL };
  }
  if (env.OPENAI_API_KEY && env.OPENAI_API_KEY.trim().length > 5) {
    return { configured: true, provider: 'OPENAI' as const, model: env.OPENAI_MODEL };
  }
  return { configured: false, provider: null, model: null };
}

aiRouter.get(
  '/status',
  requirePermission('ai:query'),
  asyncHandler(async (req, res) => {
    const llm = getLlmProviderStatus();
    return res.json({
      data: {
        llmConfigured: llm.configured,
        provider: llm.provider,
        model: llm.model,
        mode: llm.configured ? 'LLM_GROUNDED' : 'LIVE_DATA_ANALYTICS_ENGINE',
        note: llm.configured
          ? `Connected to ${llm.provider} (${llm.model}) grounded exclusively on live PostgreSQL workforce data.`
          : 'No external LLM API key (GEMINI_API_KEY or OPENAI_API_KEY) is configured. Running transparently on the Live PostgreSQL Workforce Analytics Engine with zero fabricated data.',
      },
      meta: { requestId: req.requestId, timestamp: new Date().toISOString() },
    });
  }),
);

async function synthesizeWithLlm(
  prompt: string,
  groundedContext: Record<string, unknown>,
  fallbackAnswer: string,
): Promise<{ answer: string; usedLlm: boolean; provider: string | null }> {
  const llm = getLlmProviderStatus();
  if (!llm.configured) {
    return { answer: fallbackAnswer, usedLlm: false, provider: null };
  }

  const systemInstruction =
    'You are the STAFFORA SPATIAL Enterprise Workforce Intelligence Assistant. Answer strictly using the provided live JSON database context. Cite exact employee names, codes, percentages, skills, and project codes. Never invent data and never claim you modified any records.';

  try {
    if (llm.provider === 'GEMINI') {
      const resp = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(llm.model!)}:generateContent?key=${encodeURIComponent(env.GEMINI_API_KEY)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [
              {
                role: 'user',
                parts: [
                  {
                    text: `${systemInstruction}\n\nUSER QUESTION: ${prompt}\n\nLIVE DATABASE SNAPSHOT:\n${JSON.stringify(groundedContext)}`,
                  },
                ],
              },
            ],
          }),
        },
      );
      if (resp.ok) {
        const json = (await resp.json()) as {
          candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
        };
        const text = json.candidates?.[0]?.content?.parts?.[0]?.text;
        if (text && text.trim().length > 0) {
          return { answer: text.trim(), usedLlm: true, provider: `GEMINI:${llm.model}` };
        }
      }
    } else if (llm.provider === 'OPENAI') {
      const resp = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${env.OPENAI_API_KEY}`,
        },
        body: JSON.stringify({
          model: llm.model,
          temperature: 0.2,
          messages: [
            { role: 'system', content: systemInstruction },
            {
              role: 'user',
              content: `Question: ${prompt}\n\nLive PostgreSQL Context:\n${JSON.stringify(groundedContext)}`,
            },
          ],
        }),
      });
      if (resp.ok) {
        const json = (await resp.json()) as {
          choices?: Array<{ message?: { content?: string } }>;
        };
        const text = json.choices?.[0]?.message?.content;
        if (text && text.trim().length > 0) {
          return { answer: text.trim(), usedLlm: true, provider: `OPENAI:${llm.model}` };
        }
      }
    }
  } catch {
    // Graceful fallback to live deterministic engine if external API call fails
  }

  return { answer: fallbackAnswer, usedLlm: false, provider: null };
}

aiRouter.post(
  '/query',
  requirePermission('ai:query'),
  asyncHandler(async (req, res) => {
    const { prompt } = querySchema.parse(req.body);
    const q = prompt.toLowerCase();
    const currentWeek = startOfIsoWeekUtc(new Date());

    // Fetch canonical live workforce state from PostgreSQL
    const [employees, departments, projects, skills, conflicts, staffingRequests] = await Promise.all([
      prisma.employee.findMany({
        where: { deletedAt: null },
        include: {
          department: true,
          skills: { include: { skill: true } },
          capacityRecords: { where: { weekStartDate: currentWeek }, take: 1 },
          assignments: {
            where: { status: 'ACTIVE' },
            include: { project: { select: { code: true, name: true } } },
          },
        },
      }),
      prisma.department.findMany({ where: { deletedAt: null } }),
      prisma.project.findMany({
        where: { deletedAt: null },
        include: {
          department: true,
          requirements: { include: { skill: true, assignments: { where: { status: 'ACTIVE' } } } },
          assignments: { where: { status: 'ACTIVE' } },
          conflicts: { where: { status: 'OPEN' } },
        },
      }),
      prisma.skill.findMany({ where: { isArchived: false } }),
      prisma.resourceConflict.findMany({
        where: { status: { in: ['OPEN', 'ACKNOWLEDGED'] } },
        include: { employee: true, project: true },
      }),
      prisma.staffingRequest.findMany({
        where: { status: { in: ['PENDING', 'UNDER_REVIEW'] } },
        include: { project: true, proposedEmployee: true },
      }),
    ]);

    const enrichedEmployees = employees.map((e) => {
      const cap = e.capacityRecords[0];
      const utilPct = Number(cap?.utilizationPct ?? 0);
      const netHours = Number(cap?.netAvailableHours ?? e.defaultWeeklyHours);
      const allocHours = Number(cap?.allocatedHours ?? 0);
      const remainingHours = Number(cap?.remainingHours ?? netHours);
      const remainingPct = Math.max(0, Math.round(100 - utilPct));
      return {
        id: e.id,
        employeeCode: e.employeeCode,
        fullName: e.fullName,
        position: e.position,
        seniority: e.seniority,
        employmentStatus: e.employmentStatus,
        departmentId: e.departmentId,
        departmentName: e.department.name,
        utilizationPct: utilPct,
        remainingCapacityPct: remainingPct,
        netAvailableHours: netHours,
        allocatedHours: allocHours,
        remainingHours,
        statusBand: cap?.statusBand ?? 'AVAILABLE',
        skills: e.skills.map((s) => ({
          name: s.skill.name,
          category: s.skill.category,
          proficiency: s.proficiencyLevel,
          verified: s.verificationStatus === 'VERIFIED',
        })),
        projects: e.assignments.map((a) => `${a.project.code} (${a.allocationPct}%)`),
      };
    });

    const deptMetrics = departments
      .map((d) => {
        const members = enrichedEmployees.filter((e) => e.departmentId === d.id);
        const totalNet = members.reduce((a, m) => a + m.netAvailableHours, 0);
        const totalAlloc = members.reduce((a, m) => a + m.allocatedHours, 0);
        const utilPct = totalNet > 0 ? Number(((totalAlloc / totalNet) * 100).toFixed(1)) : 0;
        return {
          departmentId: d.id,
          code: d.code,
          name: d.name,
          headcount: members.length,
          utilizationPct: utilPct,
          remainingHours: Number(Math.max(0, totalNet - totalAlloc).toFixed(1)),
          overallocatedCount: members.filter((m) => m.utilizationPct > 100).length,
        };
      })
      .sort((a, b) => b.utilizationPct - a.utilizationPct);

    // Detect matching skill mentions dynamically from live database skills!
    const matchedSkillObj = skills.find((s) => {
      const n = s.name.toLowerCase();
      return q.includes(n) || n.split(/[ /]+/).some((tok) => tok.length >= 3 && q.includes(tok));
    });

    const pctMatch = q.match(/(?:above|over|>=?|greater than|more than)\s*(\d+)\s*%/);
    const minRemainingPct = pctMatch ? Number(pctMatch[1]) : 30;
    const asksAdvanced = q.includes('advanced') || q.includes('expert') || q.includes('senior') || q.includes('l4') || q.includes('l5');

    let intent = 'WORKFORCE_SUMMARY';
    let fallbackAnswer = '';
    let reasoning = '';
    let supportingRecords: Array<Record<string, unknown>> = [];
    let recommendations: string[] = [];

    if (q.includes('department') && (q.includes('highest') || q.includes('most') || q.includes('workload') || q.includes('imbalance'))) {
      intent = 'DEPARTMENT_WORKLOAD';
      const top = deptMetrics[0];
      const lowest = deptMetrics[deptMetrics.length - 1];
      supportingRecords = deptMetrics;
      fallbackAnswer = top
        ? `**${top.name} (${top.code})** currently has the highest workload at **${top.utilizationPct}%** average utilization across ${top.headcount} employee(s) (${top.overallocatedCount} overallocated, ${top.remainingHours}h remaining weekly capacity). By comparison, **${lowest?.name}** is at **${lowest?.utilizationPct}%** (${lowest?.remainingHours}h remaining).`
        : 'No department workload data available.';
      reasoning = 'Calculated directly from current week capacity_records aggregated per active department.';
      recommendations = [
        top && top.overallocatedCount > 0
          ? `Rebalance ${top.overallocatedCount} overallocated engineer(s) in ${top.name} or defer non-critical allocations.`
          : 'Department utilization is balanced within target bands.',
      ];
    } else if (q.includes('risk') || q.includes('understaff') || q.includes('insufficient staffing')) {
      intent = 'PROJECTS_AT_RISK';
      const atRisk = projects
        .filter((p) => ['ACTIVE', 'PLANNING'].includes(p.status))
        .map((p) => {
          const requiredSlots = p.requirements.reduce((a, r) => a + r.requiredHeadcount, 0);
          const filledSlots = p.assignments.length;
          const unfilled = p.requirements
            .filter((r) => r.assignments.length < r.requiredHeadcount)
            .map((r) => `${r.roleLabel} (${r.skill.name} L${r.minProficiency}+, ${r.assignments.length}/${r.requiredHeadcount})`);
          const readinessPct = requiredSlots > 0 ? Math.min(100, Math.round((filledSlots / requiredSlots) * 100)) : 100;
          return {
            projectCode: p.code,
            projectName: p.name,
            status: p.status,
            priority: p.priority,
            readinessPct,
            openConflicts: p.conflicts.length,
            unfilledRequirements: unfilled,
          };
        })
        .filter((p) => p.readinessPct < 100 || p.openConflicts > 0)
        .sort((a, b) => a.readinessPct - b.readinessPct || b.openConflicts - a.openConflicts);

      supportingRecords = atRisk;
      fallbackAnswer =
        atRisk.length > 0
          ? `Identified **${atRisk.length} project(s) at staffing or conflict risk**:\n` +
            atRisk
              .map(
                (p) =>
                  `- **${p.projectCode} — ${p.projectName}** (${p.priority}): **${p.readinessPct}%** staffing readiness, **${p.openConflicts}** open conflict(s). Unfilled: ${p.unfilledRequirements.length > 0 ? p.unfilledRequirements.join('; ') : 'None (conflict risk only)'}.`,
              )
              .join('\n')
          : 'All active and planning projects currently meet 100% staffing readiness with zero open conflicts.';
      reasoning = 'Evaluated active/planning project_requirements vs active project_assignments and open resource_conflicts.';
      recommendations = atRisk.slice(0, 3).map(
        (p) => `Review candidate matches or approve pending staffing requests for ${p.projectCode} (${p.projectName}).`,
      );
    } else if (matchedSkillObj) {
      intent = 'SKILL_SEARCH';
      const minProf = asksAdvanced ? 4 : 1;
      const matches = enrichedEmployees
        .filter((e) =>
          e.skills.some(
            (s) => s.name.toLowerCase() === matchedSkillObj.name.toLowerCase() && s.proficiency >= minProf,
          ),
        )
        .sort((a, b) => b.remainingCapacityPct - a.remainingCapacityPct);

      supportingRecords = matches.map((m) => {
        const sk = m.skills.find((s) => s.name.toLowerCase() === matchedSkillObj.name.toLowerCase())!;
        return {
          employeeCode: m.employeeCode,
          fullName: m.fullName,
          position: m.position,
          department: m.departmentName,
          skill: sk.name,
          proficiency: `L${sk.proficiency}`,
          verified: sk.verified,
          utilizationPct: m.utilizationPct,
          remainingCapacityPct: m.remainingCapacityPct,
        };
      });

      fallbackAnswer =
        matches.length > 0
          ? `Found **${matches.length} employee(s)** with ${asksAdvanced ? 'advanced (L4–L5) ' : ''}**${matchedSkillObj.name}** skills:\n` +
            supportingRecords
              .map(
                (r) =>
                  `- **${r.fullName}** (${r.employeeCode}, ${r.position}) — **${r.proficiency}**${r.verified ? ' Verified' : ''} • Workload: **${r.utilizationPct}%** (${r.remainingCapacityPct}% free)`,
              )
              .join('\n')
          : `No active employees currently match ${matchedSkillObj.name} at level L${minProf}+.`;
      reasoning = `Filtered live employee_skills for skill "${matchedSkillObj.name}" (min proficiency L${minProf}) joined with current week capacity_records.`;
      recommendations = matches.slice(0, 2).map(
        (m) => `Consider ${m.fullName} (${m.remainingCapacityPct}% remaining capacity) for upcoming ${matchedSkillObj.name} requirements.`,
      );
    } else if (q.includes('remaining capacity') || q.includes('available') || q.includes('backend') || q.includes('frontend') || q.includes('recommend')) {
      intent = 'AVAILABLE_TALENT';
      const wantsBackend = q.includes('backend');
      const wantsFrontend = q.includes('frontend');
      const wantsAi = q.includes('ai') || q.includes('ml');

      const candidates = enrichedEmployees
        .filter((e) => {
          if (e.employmentStatus !== 'ACTIVE') return false;
          if (e.remainingCapacityPct < minRemainingPct) return false;
          if (wantsBackend) {
            return (
              e.position.toLowerCase().includes('backend') ||
              e.skills.some((s) => s.category === 'Backend')
            );
          }
          if (wantsFrontend) {
            return (
              e.position.toLowerCase().includes('frontend') ||
              e.skills.some((s) => s.category === 'Frontend')
            );
          }
          if (wantsAi) {
            return e.skills.some((s) => s.category === 'AI/ML');
          }
          return true;
        })
        .sort((a, b) => b.remainingCapacityPct - a.remainingCapacityPct);

      supportingRecords = candidates.map((c) => ({
        employeeCode: c.employeeCode,
        fullName: c.fullName,
        position: c.position,
        department: c.departmentName,
        utilizationPct: c.utilizationPct,
        remainingCapacityPct: c.remainingCapacityPct,
        remainingHours: c.remainingHours,
        topSkills: c.skills.map((s) => `${s.name} L${s.proficiency}`).join(', '),
      }));

      fallbackAnswer =
        candidates.length > 0
          ? `Found **${candidates.length} available ${wantsBackend ? 'backend ' : wantsFrontend ? 'frontend ' : wantsAi ? 'AI/ML ' : ''}employee(s)** with remaining capacity ≥ **${minRemainingPct}%**:\n` +
            candidates
              .slice(0, 10)
              .map(
                (c) =>
                  `- **${c.fullName}** (${c.employeeCode}, ${c.position} — ${c.departmentName}): **${c.remainingCapacityPct}% free** (${c.remainingHours}h/wk available, current workload ${c.utilizationPct}%) • Skills: ${c.skills.map((s) => `${s.name} L${s.proficiency}`).join(', ')}`,
              )
              .join('\n')
          : `No active employees currently have remaining capacity ≥ ${minRemainingPct}% matching your criteria.`;
      reasoning = `Queried active employees with remainingCapacityPct >= ${minRemainingPct}% from current week capacity_records.`;
      recommendations = candidates.slice(0, 2).map(
        (c) => `Draft a staffing request for ${c.fullName} (up to ${Math.min(60, c.remainingCapacityPct)}% allocation without conflict).`,
      );
    } else if (q.includes('overload') || q.includes('conflict') || q.includes('burnout')) {
      intent = 'OVERALLOCATION_CONFLICTS';
      const overloaded = enrichedEmployees.filter((e) => e.utilizationPct > 100);
      supportingRecords = conflicts.map((c) => ({
        type: c.conflictType,
        severity: c.severity,
        employee: `${c.employee.fullName} (${c.employee.employeeCode})`,
        project: c.project?.code ?? 'Multi-Project',
        peakUtilizationPct: c.peakUtilizationPct ? Number(c.peakUtilizationPct) : null,
        explanation: c.explanation,
        recommendedAction: c.recommendedAction,
      }));
      fallbackAnswer = `Detected **${overloaded.length} overallocated employee(s)** and **${conflicts.length} active conflict(s)**:\n` +
        overloaded
          .map(
            (e) =>
              `- **${e.fullName}** (${e.employeeCode}): **${e.utilizationPct}%** utilization (${e.allocatedHours}h / ${e.netAvailableHours}h) across ${e.projects.join(', ')}`,
          )
          .join('\n');
      reasoning = 'Analyzed live resource_conflicts and employees with current week utilizationPct > 100%.';
      recommendations = [
        'Open Conflict Detection Engine (/conflicts) to adjust allocation percentages or swap to available peers.',
      ];
    } else {
      // General Executive Workforce Summary
      const totalNet = enrichedEmployees.reduce((a, e) => a + e.netAvailableHours, 0);
      const totalAlloc = enrichedEmployees.reduce((a, e) => a + e.allocatedHours, 0);
      const overallUtil = totalNet > 0 ? Number(((totalAlloc / totalNet) * 100).toFixed(1)) : 0;
      const overloaded = enrichedEmployees.filter((e) => e.utilizationPct > 100).length;
      const available = enrichedEmployees.filter((e) => e.remainingCapacityPct >= 30 && e.employmentStatus === 'ACTIVE').length;

      supportingRecords = deptMetrics;
      fallbackAnswer =
        `**Live Enterprise Workforce Summary**\n` +
        `- **Total Active Workforce**: ${enrichedEmployees.length} employees across ${departments.length} departments\n` +
        `- **Overall Utilization**: **${overallUtil}%** (${totalAlloc.toFixed(1)}h allocated / ${totalNet.toFixed(1)}h net available weekly)\n` +
        `- **Available Capacity Pool**: **${available}** employees with ≥30% open capacity\n` +
        `- **Risks**: **${overloaded}** overallocated employee(s), **${conflicts.length}** active conflict(s), **${staffingRequests.length}** pending staffing request(s)\n` +
        `- **Highest Loaded Dept**: **${deptMetrics[0]?.name}** (${deptMetrics[0]?.utilizationPct}%)`;
      reasoning = 'Aggregated real-time PostgreSQL snapshot across employees, departments, capacity_records, resource_conflicts, and staffing_requests.';
      recommendations = [
        overloaded > 0 ? `Resolve ${overloaded} overallocated employee(s) in Conflict Center.` : 'Workforce load is healthy.',
        staffingRequests.length > 0 ? `Review ${staffingRequests.length} pending staffing request(s) in Staffing Approvals.` : 'No pending approvals.',
      ];
    }

    const llmResult = await synthesizeWithLlm(
      prompt,
      {
        intent,
        departmentMetrics: deptMetrics,
        supportingRecords: supportingRecords.slice(0, 15),
        openConflictsCount: conflicts.length,
        pendingStaffingRequestsCount: staffingRequests.length,
      },
      fallbackAnswer,
    );

    return res.json({
      data: {
        prompt,
        intent,
        mode: llmResult.usedLlm ? 'LLM_GROUNDED' : 'LIVE_DATA_ANALYTICS_ENGINE',
        llmConfigured: getLlmProviderStatus().configured,
        provider: llmResult.provider,
        answer: llmResult.answer,
        reasoning,
        recommendations,
        supportingRecords: supportingRecords.slice(0, 20),
        safetyNotice:
          'Read-only analysis grounded on live PostgreSQL data. AI cannot mutate assignments, approve requests, or delete records without explicit user authorization.',
      },
      meta: { requestId: req.requestId, timestamp: new Date().toISOString() },
    });
  }),
);
