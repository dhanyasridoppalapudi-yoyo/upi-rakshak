import { useState } from "react";
import { Check, Download } from "lucide-react";
import { downloadReportPdf, safeReportFilename, type ReportDocument } from "../lib/pdfReport";
import { useUpgradeT } from "../upgrade/i18n";

export default function UpgradePdfButton({
  buildReport,
  analysisId,
  className = "btn-secondary",
}: {
  buildReport: () => ReportDocument;
  analysisId: string;
  className?: string;
}) {
  const tu = useUpgradeT();
  const [state, setState] = useState<"idle" | "busy" | "done" | "failed">("idle");

  const handleClick = async () => {
    if (state === "busy") return;
    setState("busy");
    try {
      const doc = buildReport();
      await downloadReportPdf(doc, safeReportFilename(analysisId));
      setState("done");
      window.setTimeout(() => setState("idle"), 2500);
    } catch {
      setState("failed");
    }
  };

  return (
    <div className="inline-flex flex-col items-stretch gap-1">
      <button type="button" className={className} onClick={handleClick} disabled={state === "busy"}>
        {state === "done" ? (
          <Check className="h-4 w-4 text-safe" aria-hidden="true" />
        ) : (
          <Download className="h-4 w-4" aria-hidden="true" />
        )}
        {state === "busy" ? tu("common.downloadingPdf") : tu("common.downloadPdf")}
      </button>
      {state === "failed" && (
        <p className="text-sm font-medium text-danger" role="alert">
          {tu("common.pdfFailed")}
        </p>
      )}
    </div>
  );
}
