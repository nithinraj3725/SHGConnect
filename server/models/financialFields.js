export function paiseAmountField({ signed = false } = {}) {
  return {
    type: Number,
    required: true,
    immutable: true,
    validate: {
      validator(value) {
        return (
          Number.isSafeInteger(value) &&
          (signed ? value !== 0 : value > 0)
        );
      },
      message: signed
        ? 'Amount must be a non-zero, safe integer number of paise.'
        : 'Amount must be a positive, safe integer number of paise.',
    },
  };
}
