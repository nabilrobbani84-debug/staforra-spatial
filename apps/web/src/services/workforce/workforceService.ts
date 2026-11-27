import type { WorkforceSnapshotPayload } from '@staffora/shared';
import { generateMockWorkforceSnapshot } from './mock/workforceMockAdapter';

/**
 * Clean service boundary separating UI/3D state from underlying data providers.
 * Phase 2 uses the isolated Mock Adapter; backend integration phases plug in the
 * live REST (/api/v1/spatial/universe) + Socket.IO provider here without altering consumers.
 */
export interface WorkforceDataRepository {
  fetchSnapshot(scalePreset: WorkforceSnapshotPayload['scalePreset']): WorkforceSnapshotPayload;
}

class MockWorkforceRepository implements WorkforceDataRepository {
  fetchSnapshot(scalePreset: WorkforceSnapshotPayload['scalePreset']): WorkforceSnapshotPayload {
    return generateMockWorkforceSnapshot(scalePreset);
  }
}

export const workforceRepository: WorkforceDataRepository = new MockWorkforceRepository();
