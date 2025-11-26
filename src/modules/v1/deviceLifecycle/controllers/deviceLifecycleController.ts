import { Request, Response } from 'express';
import { successResponse } from '../../../../utils/httpResponse';
import { fetchDeviceLifecycle } from '../services/deviceLifecycleService';
import { generateDeviceLifecyclePdf } from '../services/deviceLifecyclePdfService';

export const lookupLifecycle = async (req: any, res: Response) => {
  const payload = await fetchDeviceLifecycle(req.body);

  const fullName = (obj: any) => {
    if (!obj) return null;
    const parts = [obj.firstName, obj.middleName, obj.lastName].filter(Boolean);
    const joined = parts.length ? parts.join(' ') : null;
    // fall back to a plain `name` field if present
    return joined || obj.name || null;
  };

  const assignmentDates = [
    payload?.currentAssignment?.patient?.assignedOn,
    payload?.currentAssignment?.clinic?.assignedOn,
    payload?.currentAssignment?.distributor?.assignedOn,
    payload?.currentAssignment?.kit?.assignedOn,
  ].filter(Boolean);
  const issuanceDate = assignmentDates.length ? assignmentDates[0] : null;

  const pdf = {
    patient: {
      name: fullName(payload?.currentAssignment?.patient),
      age: null,
      gender: null,
      mobile: payload?.currentAssignment?.patient?.contact ?? null,
      address: null,
    },
    device: {
      name: payload?.device?.name ?? null,
      model: payload?.device?.model_no ?? null,
      batchNo: null,
      serialNo: payload?.device?.serialNo ?? null,
      manufacturingDate: null,
      issuanceType: payload?.subscription?.subscriptionType ?? null,
      issuanceDate,
    },
    clinicDistributor: {
      name:
        payload?.currentAssignment?.clinic?.name ||
        payload?.currentAssignment?.distributor?.name ||
        null,
      mobile: payload?.currentAssignment?.clinic?.contact || payload?.currentAssignment?.distributor?.contact || null,
      address: null,
    },
    dates: {
      deviceWearDate: issuanceDate,
      enrolmentPeriod: payload?.subscription?.expiryDate ?? null,
    },
    accessories: [],
    returnInfo: {
      patchReturnDate: null,
      returnedToStoreBy: null,
      storeReceivedBy: null,
    },
    returnCondition: {
      visual: null,
      accessoriesReturned: null,
      missingAccessories: null,
      sanitizationNeeded: null,
      qaNotified: null,
    },
    signatures: {
      packedBy: null,
      storeCheckedBy: null,
      qcReviewedBy: null,
    },
  };

  successResponse(res, 'Device lifecycle fetched successfully.', { ...payload, pdf });
};

export const exportLifecyclePdf = async (req: any, res: Response) => {
  const { buffer, filename } = await generateDeviceLifecyclePdf(req.body);

  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
  res.send(buffer);
};
