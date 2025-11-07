import { escapeRegExp } from '../../utils/common';
import { queryFieldBuilder } from '../../helpers/queryFieldBuilder';

export const buildPaginationComponents = (
  model: any,
  data: any,
  condition: any = {}
) => {
  const limit = data.page_size && parseInt(data.page_size, 10) > 0 ? parseInt(data.page_size, 10) : 10;
  const page = data.page_index && parseInt(data.page_index, 10) > 0 ? parseInt(data.page_index, 10) : 1;
  const skip = (page - 1) * limit;
  let filters: any = {}, globalFilter: any = [], fieldFilter: any = [];

  (data.global_filter || []).forEach((item: any) => {
    const path = model.schema.path(item);
    const fieldType = path?.instance;

    switch (fieldType) {
      case 'String':
        globalFilter.push({
          [item]: { $regex: escapeRegExp(data.global_value), '$options': 'i' }
        });
        break;

      case 'Number': {
        const numValue = Number(data.global_value);
        if (!isNaN(numValue)) {
          globalFilter.push({ [item]: numValue });
        }
        break;
      }

      case 'Date': {
        const dateValue = new Date(data.global_value);

        if (!isNaN(dateValue.getTime())) {
          const start = new Date(Date.UTC(dateValue.getUTCFullYear(), dateValue.getUTCMonth(), dateValue.getUTCDate()));
          const end = new Date(Date.UTC(dateValue.getUTCFullYear(), dateValue.getUTCMonth(), dateValue.getUTCDate() + 1));

          globalFilter.push({
            [item]: { $gte: start, $lt: end }
          });
        }
        break;
      }

      case 'Boolean':
        if (typeof data.global_value === 'string' && ['true', 'false'].includes(data.global_value.toLowerCase())) {
          globalFilter.push({
            [item]: data.global_value.toLowerCase() === 'true'
          });
        }
        break;

      default:
        break;
    }
  });

  if (data && data.filters && data.filters.length) {
    (data.filters || []).forEach((item: any) => fieldFilter.push({ [item.field]: queryFieldBuilder(item) }));
  }

  if (globalFilter && globalFilter.length) filters = { $and: [{ $or: globalFilter }] };

  if (fieldFilter && fieldFilter.length) {
    if (filters.$and) filters.$and.push({ $and: fieldFilter });
    else filters = { $and: [{ $and: fieldFilter }] }
  }

  const filtersObj = Object.assign(filters, condition);
  const sortOrder = data.sort_order ?? -1;
  const sortField = data.sort_by || 'updated_on';

  return {
    filtersObj,
    limit,
    page,
    skip,
    sortField,
    sortOrder,
  };
};

const paginate = (schema: any) => {
  schema.statics.paginate = async function (data: any, condition: any = {}, fieldData: any = {}) {
    const { filtersObj, limit, skip, sortField, sortOrder } = buildPaginationComponents(this, data, condition);

    const countPromise = this.countDocuments(filtersObj).collation({ locale: 'en', strength: 2 }).exec();
    let docsPromise = this.find(filtersObj, fieldData)
      .collation({ locale: 'en', strength: 2 })
      .sort([[sortField, sortOrder]])
      .skip(skip)
      .limit(limit)
      .exec();

    return Promise.all([countPromise, docsPromise]).then((values) => {
      const [totalResults, results] = values;
      return {
        count: totalResults,
        list: results
      };
    });
  }
}

export default paginate;
