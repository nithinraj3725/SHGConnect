export function preventFinancialRecordDeletion(schema) {
  const rejectDelete = function rejectDelete() {
    throw new Error(
      'Financial records cannot be deleted. Record a correction instead.'
    );
  };

  schema.pre('deleteOne', { document: true, query: false }, rejectDelete);
  schema.pre('deleteOne', { document: false, query: true }, rejectDelete);
  schema.pre('deleteMany', rejectDelete);
  schema.pre('findOneAndDelete', rejectDelete);
}
