import { useCallback, useState } from 'react';
import { CleanedDatasetBundle, DatasetKey, NavTab } from './types/data';
import {
  buildSampleDatasetBundle,
  cleanEnterprisesCsv,
  cleanMarketsCsv,
  cleanTradeCsv,
} from './utils/csvCleaner';
import {
  EXPECTED_FILENAMES,
  generateSampleEnterprisesCsv,
  generateSampleMarketsCsv,
  generateSampleTradeCsv,
} from './data/sampleData';
import { Sidebar } from './components/Sidebar';
import { TopBar } from './components/TopBar';
import { UploadCsvModal } from './components/UploadCsvModal';
import { ExecutiveOverviewView } from './views/ExecutiveOverviewView';
import { InternationalTradeView } from './views/InternationalTradeView';
import { ProvincialView } from './views/ProvincialView';
import { DataQualityAuditView } from './views/DataQualityAuditView';

export default function App() {
  const [datasets, setDatasets] = useState<CleanedDatasetBundle>(() =>
    buildSampleDatasetBundle()
  );
  const [activeTab, setActiveTab] = useState<NavTab>('overview');
  const [uploadModalOpen, setUploadModalOpen] = useState<boolean>(false);
  const [mobileNavOpen, setMobileNavOpen] = useState<boolean>(false);

  const handleUploadCsv = useCallback(
    (key: DatasetKey, filename: string, csvText: string): string[] => {
      if (key === 'enterprises') {
        const result = cleanEnterprisesCsv(csvText, filename, 'uploaded');
        if (result.audit.errors.length > 0) return result.audit.errors;
        if (result.rows.length === 0) {
          return ['No valid enterprise rows were found after removing blank rows.'];
        }
        setDatasets((prev) => ({ ...prev, enterprises: result }));
        return [];
      }

      if (key === 'markets') {
        const result = cleanMarketsCsv(csvText, filename, 'uploaded');
        if (result.audit.errors.length > 0) return result.audit.errors;
        if (result.rows.length === 0) {
          return ['No valid market rows were found after removing blank rows.'];
        }
        setDatasets((prev) => ({ ...prev, markets: result }));
        return [];
      }

      const result = cleanTradeCsv(csvText, filename, 'uploaded');
      if (result.audit.errors.length > 0) return result.audit.errors;
      if (result.rows.length === 0) {
        return ['No valid trade rows were found after parsing the CSV.'];
      }
      setDatasets((prev) => ({ ...prev, trade: result }));
      return [];
    },
    []
  );

  const handleResetDataset = useCallback((key: DatasetKey) => {
    setDatasets((prev) => {
      if (key === 'enterprises') {
        return {
          ...prev,
          enterprises: cleanEnterprisesCsv(
            generateSampleEnterprisesCsv(),
            EXPECTED_FILENAMES.enterprises,
            'sample'
          ),
        };
      }
      if (key === 'markets') {
        return {
          ...prev,
          markets: cleanMarketsCsv(
            generateSampleMarketsCsv(),
            EXPECTED_FILENAMES.markets,
            'sample'
          ),
        };
      }
      return {
        ...prev,
        trade: cleanTradeCsv(
          generateSampleTradeCsv(),
          EXPECTED_FILENAMES.trade,
          'sample'
        ),
      };
    });
  }, []);

  const handleResetAll = useCallback(() => {
    setDatasets(buildSampleDatasetBundle());
  }, []);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex">
      <Sidebar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        datasets={datasets}
        mobileOpen={mobileNavOpen}
        onCloseMobile={() => setMobileNavOpen(false)}
      />

      <div className="flex-1 min-w-0 flex flex-col">
        <TopBar
          activeTab={activeTab}
          datasets={datasets}
          onOpenUploadModal={() => setUploadModalOpen(true)}
          onOpenMobileNav={() => setMobileNavOpen(true)}
        />

        <main className="flex-1 px-4 sm:px-6 lg:px-8 py-6 max-w-[1440px] w-full mx-auto">
          {activeTab === 'overview' && (
            <ExecutiveOverviewView datasets={datasets} onNavigate={setActiveTab} />
          )}
          {activeTab === 'trade' && (
            <InternationalTradeView rows={datasets.trade.rows} />
          )}
          {activeTab === 'provincial' && (
            <ProvincialView
              enterprises={datasets.enterprises.rows}
              markets={datasets.markets.rows}
            />
          )}
          {activeTab === 'audit' && <DataQualityAuditView datasets={datasets} />}
        </main>
      </div>

      <UploadCsvModal
        isOpen={uploadModalOpen}
        onClose={() => setUploadModalOpen(false)}
        datasets={datasets}
        onUploadCsv={handleUploadCsv}
        onResetDataset={handleResetDataset}
        onResetAll={handleResetAll}
      />
    </div>
  );
}
