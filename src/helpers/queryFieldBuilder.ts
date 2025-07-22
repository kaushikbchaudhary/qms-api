export const queryFieldBuilder = ({ operator, value, subType }: any) => {
  const parseDate = (dateStr: string) => {
    const date = new Date(dateStr);
    if (isNaN(date.getTime())) {
      throw new Error(`Invalid date: ${dateStr}`);
    }
    return date;
  };

  switch (operator) {
    case 'neq':
      if (subType === 'date') {
        const start = new Date(Date.UTC(new Date(value.min).getUTCFullYear(), new Date(value.min).getUTCMonth(), new Date(value.min).getUTCDate()));
        const end = new Date(Date.UTC(new Date(value.max).getUTCFullYear(), new Date(value.max).getUTCMonth(), new Date(value.max).getUTCDate() + 1));
        return { $not: { $gte: start, $lt: end } };
      }
      return { $ne: value };

    case 'in':
      return subType === 'string'
        ? { $regex: value, $options: 'i' }
        : { $in: typeof value === 'string' ? (value || '').split(',') : value };

    case 'nin':
      return subType === 'string'
        ? { $not: { $regex: value, $options: 'i' } }
        : { $nin: typeof value === 'string' ? (value || '').split(',') : value };

    case 'nl': // null check
      return { $not: { $type: subType } };

    case 'nnl': // not null check
      return { $type: subType };

    case 'sw': // starts with
      return { $regex: new RegExp(`^${value}`, 'i') };

    case 'ew': // ends with
      return { $regex: new RegExp(`${value}$`, 'i') };

    case 'lte':
      if (subType === 'date') {
        const date = parseDate(value);
        const endOfDay = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate() + 1));
        return { $lt: endOfDay }; // Treat `lte` as less than start of next day
      }
      return { $lte: value };

    case 'gte':
      if (subType === 'date') {
        const date = parseDate(value);
        const startOfDay = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
        return { $gte: startOfDay };
      }
      return { $gte: value };

    case 'lt':
      if (subType === 'date') {
        const date = parseDate(value);
        const startOfDay = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
        return { $lt: startOfDay };
      }
      return { $lt: value };

    case 'gt':
      if (subType === 'date') {
        const date = parseDate(value);
        const endOfDay = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate() + 1));
        return { $gte: endOfDay };
      }
      return { $gt: value };

    case 'ltegte':
      if (subType === 'date') {
        const minDate = parseDate(value.min);
        const maxDate = parseDate(value.max);

        const start = new Date(Date.UTC(minDate.getUTCFullYear(), minDate.getUTCMonth(), minDate.getUTCDate()));
        const end = new Date(Date.UTC(maxDate.getUTCFullYear(), maxDate.getUTCMonth(), maxDate.getUTCDate() + 1));

        return { $gte: start, $lt: end };
      }
      return { $gte: value.min, $lte: value.max };

    case 'eq':
      if (subType === 'date') {
        const date = parseDate(value.min);
        const start = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
        const end = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate() + 1));

        console.log(start, end);
        
      
        return { $gte: start, $lt: end };
      }
      return { $eq: value };

    default:
      return value;
  }
}