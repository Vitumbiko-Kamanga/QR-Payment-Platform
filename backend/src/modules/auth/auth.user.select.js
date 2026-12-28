const publicUserSelect = {
  id: true,
  fullName: true,
  email: true,
  phoneNumber: true,
  platformRole: true,
  isActive: true,
  createdAt: true,

  memberships: {
    select: {
      id: true,
      role: true,
      status: true,
      merchant: {
        select: {
          id: true,
          businessName: true,
          slug: true,
          status: true,
        },
      },
    },
  },
};

export { publicUserSelect };