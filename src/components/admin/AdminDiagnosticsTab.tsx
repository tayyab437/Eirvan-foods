import React, { useState } from 'react';
import { Server, Download, Copy, CheckCircle2 } from 'lucide-react';
import { apiRequest } from '../../services/apiClient';
import {
  IONOS_PHP_SECRETS_TEMPLATE,
  IONOS_DEPLOYMENT_CHECKLIST,
} from '../../services/ionosExport';
import { triggerDownloadFile } from './adminTypes';

interface AdminDiagnosticsTabProps {
  onBackfillCatalog: () => Promise<{ createdMissingDocs: number }>;
}

export const AdminDiagnosticsTab: React.FC<AdminDiagnosticsTabProps> = ({
  onBackfillCatalog,
}) => {
  const [checkingHealth, setCheckingHealth] = useState(false);
  const [healthResult, setHealthResult] = useState<{ ok: boolean; status: number; body: string } | null>(null);
  const [copiedSecrets, setCopiedSecrets] = useState(false);
  const [backfilling, setBackfilling] = useState(false);
  const [backfillMsg, setBackfillMsg] = useState<string | null>(null);

  const handleCopySecrets = () => {
    navigator.clipboard.writeText(IONOS_PHP_SECRETS_TEMPLATE);
    setCopiedSecrets(true);
    setTimeout(() => setCopiedSecrets(false), 2000);
  };

  return (
    <div className="py-4 space-y-6">
      <div className="bg-[#0F354D] text-white p-6 sm:p-8 rounded-2xl border border-[#0A2536] space-y-4">
        <div className="flex items-center space-x-2 text-[#B5843A]">
          <Server className="w-5 h-5" />
          <span className="text-xs font-bold uppercase tracking-wider">
            Single-Host IONOS Webspace Architecture
          </span>
        </div>
        <h2 className="font-serif text-2xl sm:text-3xl font-bold">
          IONOS PHP 8.x + Firebase Firestore REST Diagnostics
        </h2>
        <p className="text-xs sm:text-sm text-[#FAF7F1]/80 leading-relaxed max-w-3xl">
          Compiled React SPA &amp; Apache <code className="font-mono text-white">public_html/.htaccess</code> at web root paired with the PHP 8.x REST API (<code className="font-mono text-white">public_html/api/index.php</code> → <code className="font-mono text-white">backend/</code>) connected to Firebase project <code className="font-mono text-white">gen-lang-client-0351129330</code> (DB: <code className="font-mono text-white">ai-studio-zauqesehatpremiu-a42b0907-2253-405b-8d7e-9cfd4b314afc</code>).
        </p>

        <div className="flex flex-wrap gap-3 pt-2">
          <button
            type="button"
            disabled={checkingHealth}
            onClick={async () => {
              setCheckingHealth(true);
              setHealthResult(null);
              try {
                const data = await apiRequest('/api/health', { requireAuth: true });
                setHealthResult({
                  ok: true,
                  status: 200,
                  body: JSON.stringify(data, null, 2),
                });
              } catch (err) {
                setHealthResult({
                  ok: false,
                  status: 0,
                  body: err instanceof Error ? err.message : 'Unable to reach /api/health',
                });
              } finally {
                setCheckingHealth(false);
              }
            }}
            className="px-4 py-2.5 bg-[#B5843A] hover:bg-[#93692B] text-white rounded-xl text-xs font-bold flex items-center space-x-2 shadow-xs cursor-pointer disabled:opacity-50"
          >
            <Server className="w-4 h-4" />
            <span>{checkingHealth ? 'Testing /api/health...' : 'Test /api/health Endpoint'}</span>
          </button>

          <button
            type="button"
            onClick={() =>
              triggerDownloadFile(IONOS_PHP_SECRETS_TEMPLATE, 'secrets.example.php', 'text/plain')
            }
            className="px-4 py-2.5 bg-white/10 hover:bg-white/20 text-white rounded-xl text-xs font-bold flex items-center space-x-2 cursor-pointer"
          >
            <Download className="w-4 h-4" />
            <span>Download secrets.example.php</span>
          </button>
        </div>

        {healthResult && (
          <div
            className={`mt-3 p-4 rounded-xl text-xs font-mono border ${
              healthResult.ok
                ? 'bg-emerald-950/60 border-emerald-400/40 text-emerald-100'
                : 'bg-amber-950/60 border-amber-400/40 text-amber-100'
            }`}
          >
            <div className="font-bold mb-1">
              GET /api/health → HTTP {healthResult.status || 'Network Error'}
            </div>
            <pre className="whitespace-pre-wrap break-words text-[11px]">{healthResult.body}</pre>
          </div>
        )}
      </div>

      {/* PHP Secrets Template */}
      <div className="bg-white rounded-2xl p-6 sm:p-8 border border-[#E3DBCD] shadow-xs space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#E3DBCD]">
          <div>
            <h3 className="font-serif text-lg font-bold text-[#15222E]">
              1. PHP Secrets Template (private/config/secrets.example.php)
            </h3>
            <p className="text-xs text-[#526372]">
              Copy into <code className="font-mono">private/config/secrets.php</code> as a sibling directory above <code className="font-mono">public_html/</code> on IONOS.
            </p>
          </div>

          <button
            type="button"
            onClick={handleCopySecrets}
            className="px-3 py-1.5 bg-[#FAF7F1] hover:bg-[#F1ECE2] text-xs font-bold rounded-lg border border-[#E3DBCD] flex items-center space-x-1.5 cursor-pointer"
          >
            {copiedSecrets ? (
              <>
                <CheckCircle2 className="w-3.5 h-3.5 text-[#478A33]" />
                <span>Copied</span>
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5 text-[#526372]" />
                <span>Copy Template</span>
              </>
            )}
          </button>
        </div>

        <pre className="p-4 bg-[#0A2536] text-[#FAF7F1] text-[11px] font-mono rounded-xl overflow-x-auto max-h-72 leading-relaxed">
          {IONOS_PHP_SECRETS_TEMPLATE}
        </pre>
      </div>

      {/* Safe Catalog Backfill */}
      <div className="bg-white rounded-2xl p-6 sm:p-8 border border-[#E3DBCD] shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <h3 className="font-serif text-lg font-bold text-[#15222E]">
            Initialize Missing Firestore Catalog Collections (Safe Backfill)
          </h3>
          <p className="text-xs text-[#526372] max-w-2xl">
            Creates missing category, Shahi box packaging, ingredient, or starter product documents in Firestore without overwriting existing records.
          </p>
          {backfillMsg && <p className="text-xs font-semibold text-[#478A33] pt-1">{backfillMsg}</p>}
        </div>
        <button
          type="button"
          disabled={backfilling}
          onClick={async () => {
            setBackfilling(true);
            setBackfillMsg(null);
            try {
              const res = await onBackfillCatalog();
              setBackfillMsg(
                `Safe backfill completed: ${res.createdMissingDocs} missing catalog document(s) created.`
              );
            } catch (err) {
              setBackfillMsg(err instanceof Error ? err.message : 'Backfill failed.');
            } finally {
              setBackfilling(false);
            }
          }}
          className="px-4 py-2.5 bg-[#0F354D] hover:bg-[#0A2536] text-white text-xs font-bold rounded-xl shrink-0 cursor-pointer disabled:opacity-50"
        >
          {backfilling ? 'Checking Firestore...' : 'Backfill Missing Docs'}
        </button>
      </div>

      {/* Deployment Checklist */}
      <div className="bg-[#FAF7F1] p-6 sm:p-8 rounded-2xl border border-[#E3DBCD] space-y-3">
        <h3 className="font-serif text-lg font-bold text-[#0F354D]">
          IONOS Single-Hosting Deployment Checklist (PHP 8.x + Firestore REST)
        </h3>
        <ol className="list-decimal list-inside space-y-2 text-xs text-[#15222E] leading-relaxed">
          {IONOS_DEPLOYMENT_CHECKLIST.map((item, idx) => (
            <li key={idx}>{item}</li>
          ))}
        </ol>
      </div>
    </div>
  );
};
