import { AIReportGenerator } from '../components/ai/AIReportGenerator';

export function MemberReportsPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold tracking-tight text-[#26352F]">My Financial Reports</h1>
        <p className="mt-1 text-xs text-[#77817A]">
          Create a read-only summary of your personal financial activity.
        </p>
      </div>
      <AIReportGenerator role="member" />
    </div>
  );
}
