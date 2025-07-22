import { escapeRegExp } from '../../utils/common';
import { queryFieldBuilder } from '../../helpers/queryFieldBuilder';

const paginate = (schema: any) => {
  schema.statics.paginate = async function (data: any, condition: any = {}, fieldData: any = {}) {
    const limit = data.page_size && parseInt(data.page_size, 10) > 0 ? parseInt(data.page_size, 10) : 10;
    const page = data.page_index && parseInt(data.page_index, 10) > 0 ? parseInt(data.page_index, 10) : 1;
    const skip = (page - 1) * limit;
    let filters: any = {}, globalFilter: any = [], fieldFilter: any = [];

    (data.global_filter || []).forEach((item: any) => {
      const path = this.schema.path(item);
      const fieldType = path?.instance;

      switch (fieldType) {
        case 'String':
          globalFilter.push({
            [item]: { $regex: escapeRegExp(data.global_value), '$options': 'i' }
          });
          break;

        case 'Number':
          const numValue = Number(data.global_value);
          if (!isNaN(numValue)) {
            globalFilter.push({ [item]: numValue });
          }
          break;

        case 'Date':
          const dateValue = new Date(data.global_value);

          if (!isNaN(dateValue.getTime())) {
            const start = new Date(Date.UTC(dateValue.getUTCFullYear(), dateValue.getUTCMonth(), dateValue.getUTCDate()));
            const end = new Date(Date.UTC(dateValue.getUTCFullYear(), dateValue.getUTCMonth(), dateValue.getUTCDate() + 1));

            globalFilter.push({
              [item]: { $gte: start, $lt: end }
            });
          }
          break;

        case 'Boolean':
          if (['true', 'false'].includes(data.global_value.toLowerCase())) {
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

    let filtersObj = Object.assign(filters, condition);

    const countPromise = this.countDocuments(filtersObj).collation({ locale: 'en', strength: 2 }).exec();

    if (!data.sort_order) data.sort_order = -1;
    const sortField = data.sort_by || 'updated_on';
    let docsPromise = this.find(filtersObj, fieldData).collation({ locale: 'en', strength: 2 }).sort([[sortField, data.sort_order]]).skip(skip).limit(limit);
    docsPromise = docsPromise.exec();

    return Promise.all([countPromise, docsPromise]).then((values) => {
      const [totalResults, results] = values;
      const result = {
        count: totalResults,
        list: results
      };
      return Promise.resolve(result);
    });
  }
}

export default paginate;
