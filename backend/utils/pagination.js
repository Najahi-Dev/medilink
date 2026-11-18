const pagination = (query) => {
  const page = Math.max(1, Number.parseInt(query.page, 10) || 1);
  const limit = Math.min(100, Math.max(1, Number.parseInt(query.limit, 10) || 20));
  const sortBy = /^[a-zA-Z][\w.]*$/.test(query.sortBy || "") ? query.sortBy : "createdAt";
  const sortOrder = query.sortOrder === "asc" ? 1 : -1;
  return { page, limit, skip: (page - 1) * limit, sort: { [sortBy]: sortOrder } };
};

module.exports = pagination;
