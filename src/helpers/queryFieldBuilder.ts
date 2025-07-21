export const queryFieldBuilder = ({ operator, value, subType }: any) => {
  switch (operator) {
    case 'neq':
      return subType === 'date'
        ? { $gte: value.min, $lte: value.max }
        : { $ne: value };

    case 'in':
      return subType === 'string'
        ? { $regex: value, $options: 'i' }
        : { $in: typeof value === 'string' ? (value || '').split(',') : value };

    case 'nin':
      return subType === 'string'
        ? { $not: { $regex: value, $options: 'i' } }
        : { $nin: typeof value === 'string' ? (value || '').split(',') : value };

    case 'nl':  // null check
      return { $not: { $type: subType } };

    case 'nnl': // not null check
      return { $type: subType };

    case 'sw': // starts with
      return { $regex: new RegExp(`^${value}`, 'i') };

    case 'ew': // ends with
      return { $regex: new RegExp(`${value}$`, 'i') };

    case 'lte':
      return { $lte: value };

    case 'gte':
      return { $gte: value };

    case 'lt':
      return { $lt: value };

    case 'gt':
      return { $gt: value };

    case 'ltegte':
      return { $gte: value.min, $lte: value.max };

    case 'eq':
      return subType === 'date'
        ? { $gte: value.min, $lte: value.max }
        : { $eq: value };

    default:
      return value;
  }
}
