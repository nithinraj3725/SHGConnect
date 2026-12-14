import { AlertCircle } from 'lucide-react';

export function CorrectionForm({ onCancel }) {
  return (
    <div className="space-y-4">
      <div
        role="status"
        className="flex items-start gap-2.5 rounded-xl border border-[#D49B42]/30 bg-[#D49B42]/8 px-3.5 py-3 text-xs text-[#7D5817]"
      >
        <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
        <p>
          Correction entries are not supported by the backend. No correction can be recorded from this demo.
        </p>
      </div>
      {onCancel && (
        <div className="flex justify-end">
          <button
            type="button"
            onClick={onCancel}
            className="rounded-xl border border-[#E8E9E3] bg-white px-4 py-2.5 text-xs font-medium text-[#26352F] hover:bg-[#F6F4ED]"
          >
            Close
          </button>
        </div>
      )}
    </div>
  );
}
