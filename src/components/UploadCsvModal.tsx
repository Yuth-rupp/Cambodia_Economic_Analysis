import { ChangeEvent, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  RotateCcw,
  Upload,
  X,
} from 'lucide-react';
import { CleanedDatasetBundle, DatasetKey } from '../types/data';
import {
  EXPECTED_FILENAMES,
  generateSampleEnterprisesCsv,
  generateSampleMarketsCsv,
  generateSampleTradeCsv,
} from '../data/sampleData';
import { downloadTextFile } from '../utils/formatters';

interface UploadCsvModalProps {
  isOpen: boolean;
  onClose: () => void;
  datasets: CleanedDatasetBundle;
  onUploadCsv: (key: DatasetKey, filename: string, csvText: string) => string[];
  onResetDataset: (key: DatasetKey) => void;
  onResetAll: () => void;
}

interface SlotConfig {
  key: DatasetKey;
  title: string;
  expectedFilename: string;
  requiredColumns: string;
  cleaningNote: string;
}

const SLOTS: SlotConfig[] = [
  {
    key: 'enterprises',
    title: '1. Enterprises & Companies (2024)',
    expectedFilename: EXPECTED_FILENAMES.enterprises,
    requiredColumns: 'capital_province_en, capital_province_kh, number_of_enterprises',
    cleaningNote: 'Removes blank rows, validates 25 unique provinces, casts counts to integer.',
  },
  {
    key: 'markets',
    title: '2. Markets Inventory (2024)',
    expectedFilename: EXPECTED_FILENAMES.markets,
    requiredColumns: 'capital_province_en, capital_province_kh, total_amount_of_market',
    cleaningNote: 'Removes blank rows, validates 25 unique provinces, casts counts to integer.',
  },
  {
    key: 'trade',
    title: '3. International Trade (2021–2025)',
    expectedFilename: EXPECTED_FILENAMES.trade,
    requiredColumns:
      'ref_year, ref_month, partner_country_en, partner_country_km, export_usd, import_usd, ... version',
    cleaningNote:
      'Validates 21 rows/month, preserves Final/Provisional version, audits USD & KHR arithmetic.',
  },
];

export function UploadCsvModal({
  isOpen,
  onClose,
  datasets,
  onUploadCsv,
  onResetDataset,
  onResetAll,
}: UploadCsvModalProps) {
  const [slotErrors, setSlotErrors] = useState<Record<DatasetKey, string[]>>({
    enterprises: [],
    markets: [],
    trade: [],
  });
  const [slotMessages, setSlotMessages] = useState<Record<DatasetKey, string>>({
    enterprises: '',
    markets: '',
    trade: '',
  });

  const fileInputRefs: Record<DatasetKey, React.RefObject<HTMLInputElement | null>> = {
    enterprises: useRef<HTMLInputElement | null>(null),
    markets: useRef<HTMLInputElement | null>(null),
    trade: useRef<HTMLInputElement | null>(null),
  };

  if (!isOpen) return null;

  const handleFileChange = (key: DatasetKey, e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = () => {
      const text = typeof reader.result === 'string' ? reader.result : '';
      const errors = onUploadCsv(key, file.name, text);
      if (errors.length > 0) {
        setSlotErrors((prev) => ({ ...prev, [key]: errors }));
        setSlotMessages((prev) => ({ ...prev, [key]: '' }));
      } else {
        setSlotErrors((prev) => ({ ...prev, [key]: [] }));
        setSlotMessages((prev) => ({
          ...prev,
          [key]: `Loaded "${file.name}" and executed automated cleaning rules.`,
        }));
      }
    };
    reader.readAsText(file, 'UTF-8');
    // Allow re-uploading the same file
    e.target.value = '';
  };

  const handleDownloadSample = (key: DatasetKey) => {
    if (key === 'enterprises') {
      downloadTextFile(EXPECTED_FILENAMES.enterprises, generateSampleEnterprisesCsv());
    } else if (key === 'markets') {
      downloadTextFile(EXPECTED_FILENAMES.markets, generateSampleMarketsCsv());
    } else {
      downloadTextFile(EXPECTED_FILENAMES.trade, generateSampleTradeCsv());
    }
  };

  const handleResetSingle = (key: DatasetKey) => {
    onResetDataset(key);
    setSlotErrors((prev) => ({ ...prev, [key]: [] }));
    setSlotMessages((prev) => ({ ...prev, [key]: 'Restored sample reference dataset.' }));
  };

  const handleResetAllClick = () => {
    onResetAll();
    setSlotErrors({ enterprises: [], markets: [], trade: [] });
    setSlotMessages({
      enterprises: '',
      markets: '',
      trade: '',
    });
  };

  const hasAnyUploaded =
    datasets.enterprises.audit.sourceType === 'uploaded' ||
    datasets.markets.audit.sourceType === 'uploaded' ||
    datasets.trade.audit.sourceType === 'uploaded';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50"
      role="dialog"
      aria-modal="true"
      aria-labelledby="upload-modal-title"
    >
      <div className="bg-white border border-slate-200 rounded-lg w-full max-w-3xl max-h-[90vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-200 flex items-start justify-between gap-4">
          <div>
            <h2 id="upload-modal-title" className="font-display font-semibold text-lg text-[#0F2942]">
              Upload / Replace Official CSV Datasets
            </h2>
            <p className="text-xs text-slate-500 mt-1">
              Files are parsed and cleaned entirely in your browser. All Khmer UTF-8 headers, blank-row filters, and trade arithmetic audits run automatically.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-md cursor-pointer"
            aria-label="Close modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 overflow-y-auto divide-y divide-slate-200 space-y-5">
          {SLOTS.map((slot, index) => {
            const audit = datasets[slot.key].audit;
            const errors = slotErrors[slot.key];
            const message = slotMessages[slot.key];
            const isUploaded = audit.sourceType === 'uploaded';

            return (
              <div key={slot.key} className={index > 0 ? 'pt-5' : ''}>
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                  <div className="space-y-1 min-w-0 flex-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <FileSpreadsheet className="w-4 h-4 text-[#0F2942] shrink-0" aria-hidden="true" />
                      <h3 className="text-sm font-semibold text-slate-900">{slot.title}</h3>
                      <span className="text-xs text-slate-500">
                        · {isUploaded ? 'Uploaded CSV' : 'Sample Reference'}
                      </span>
                    </div>
                    <p className="text-xs font-mono text-slate-600 truncate">
                      Expected: {slot.expectedFilename}
                    </p>
                    <p className="text-xs text-slate-500">{slot.cleaningNote}</p>
                    <p className="text-[11px] text-slate-400 font-mono">
                      Columns: {slot.requiredColumns}
                    </p>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <input
                      ref={fileInputRefs[slot.key]}
                      type="file"
                      accept=".csv,text/csv"
                      className="hidden"
                      onChange={(e) => handleFileChange(slot.key, e)}
                    />
                    <button
                      type="button"
                      onClick={() => fileInputRefs[slot.key].current?.click()}
                      className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-white bg-[#0F2942] hover:bg-[#193d5e] rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>{isUploaded ? 'Replace CSV' : 'Upload CSV'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDownloadSample(slot.key)}
                      className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                      title="Download sample reference CSV"
                    >
                      <Download className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Sample</span>
                    </button>
                    {isUploaded && (
                      <button
                        type="button"
                        onClick={() => handleResetSingle(slot.key)}
                        className="p-2 text-slate-500 hover:text-slate-800 hover:bg-slate-100 rounded-md cursor-pointer"
                        title="Revert to sample data"
                        aria-label={`Revert ${slot.title} to sample data`}
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                {/* Live cleaning stats line */}
                <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-600 bg-slate-50 px-3 py-2 rounded border border-slate-200/70">
                  <span className="font-medium text-slate-800 truncate max-w-[260px]">
                    Active: {audit.activeFilename}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums">
                    {audit.validRowCount.toLocaleString()} valid rows
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums">
                    {audit.blankRowsRemoved} blank dropped
                  </span>
                  {audit.distinctProvinces !== undefined && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">
                        {audit.distinctProvinces}/25 provinces
                      </span>
                    </>
                  )}
                  {audit.distinctMonths !== undefined && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">
                        {audit.distinctMonths} months
                      </span>
                    </>
                  )}
                </div>

                {errors.length > 0 && (
                  <div className="mt-2 flex items-start gap-2 text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded px-3 py-2">
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                    <div>
                      <p className="font-semibold">Schema validation failed — previous dataset kept</p>
                      <p className="mt-0.5">{errors.join(' ')}</p>
                    </div>
                  </div>
                )}

                {message && errors.length === 0 && (
                  <div className="mt-2 flex items-center gap-2 text-xs text-emerald-800 bg-emerald-50 border border-emerald-200 rounded px-3 py-2">
                    <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" aria-hidden="true" />
                    <span>{message}</span>
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-slate-200 bg-slate-50 flex items-center justify-between gap-4">
          <div>
            {hasAnyUploaded && (
              <button
                type="button"
                onClick={handleResetAllClick}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 hover:text-slate-900 hover:bg-slate-200/70 rounded-md transition-colors cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Restore All Sample Datasets</span>
              </button>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-medium text-white bg-[#0F2942] hover:bg-[#193d5e] rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
