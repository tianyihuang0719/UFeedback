export function reportWithLatestEdit(listed, saved) {
  if (
    !saved ||
    (listed.updatedAt ?? listed.createdAt) > (saved.updatedAt ?? saved.createdAt)
  ) {
    return listed;
  }
  return {
    ...listed,
    description: saved.description,
    rating: saved.rating,
    updatedAt: saved.updatedAt ?? saved.createdAt,
  };
}
