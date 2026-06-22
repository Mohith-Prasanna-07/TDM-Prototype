import { useEffect, useState } from 'react';
import axios from 'axios';
import { motion } from 'framer-motion';
import {
  Database, Upload, Settings, Play, CheckCircle2, Clock,
  AlertTriangle, Eye, FileText, Activity, Lock, ChevronRight,
  Shield, ChevronDown, Tags, SlidersHorizontal, TableProperties,
} from 'lucide-react';
import { Card, CardContent } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { MetricCard } from '../components/ui/MetricCard';
import { PageHeader } from '../components/ui/PageHeader';
import { useAuth } from '../context/AuthContext';
import { API_BASE_URL, sampleColumns } from '../lib/constants';

const workflowSteps = [
  { id: 1, label: 'Sandbox & Source', icon: Database },
  { id: 2, label: 'Rule Configuration', icon: Settings },
  { id: 3, label: 'Run Summary', icon: Play },
  { id: 4, label: 'Review Output', icon: Eye },
];

function WorkflowProgress({ activeStep }) {
  const stages = [
    { label: 'Extraction', range: [1] },
    { label: 'Anonymization', range: [2, 3] },
    { label: 'Publish', range: [4] },
  ];

  const getStageStatus = (stage) => {
    const maxStep = Math.max(...stage.range);
    const minStep = Math.min(...stage.range);
    if (activeStep > maxStep) return 'completed';
    if (activeStep >= minStep && activeStep <= maxStep) return 'active';
    return 'pending';
  };

  const progressPercent =
    activeStep === 1 ? '20%' : activeStep === 2 ? '45%' : activeStep === 3 ? '70%' : '100%';

  return (
    <Card className="rounded-2xl shadow-sm">
      <CardContent className="p-5">
        <div className="flex flex-col gap-4">
          <div className="flex items-center justify-between">
            {stages.map((stage, index) => {
              const status = getStageStatus(stage);
              return (
                <div key={stage.label} className="flex flex-col items-center text-center">
                  <div
                    className={`flex h-9 w-9 items-center justify-center rounded-full text-[13px] font-semibold ${
                      status === 'completed'
                        ? 'bg-emerald-600 text-white'
                        : status === 'active'
                        ? 'bg-slate-900 text-white'
                        : 'bg-slate-200 text-slate-500'
                    }`}
                  >
                    {status === 'completed' ? '✓' : index + 1}
                  </div>
                  <p className={`mt-2 text-[11px] font-medium ${status === 'active' ? 'text-slate-900' : 'text-slate-500'}`}>
                    {stage.label}
                  </p>
                </div>
              );
            })}
          </div>
          <div className="h-3 overflow-hidden rounded-full bg-slate-200">
            <div
              className="h-full rounded-full bg-slate-900 transition-all duration-500"
              style={{ width: progressPercent }}
            />
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

function Stepper({ activeStep }) {
  return (
    <div className="grid grid-cols-4 gap-3">
      {workflowSteps.map((step) => {
        const Icon = step.icon;
        const isActive = activeStep === step.id;
        const isDone = activeStep > step.id;
        return (
          <div
            key={step.id}
            className={`rounded-2xl border p-4 transition ${
              isActive
                ? 'border-slate-900 bg-slate-900 text-white'
                : isDone
                ? 'border-emerald-200 bg-emerald-50 text-slate-900'
                : 'border-slate-200 bg-white text-slate-600'
            }`}
          >
            <div className="flex items-center justify-between">
              <Icon className="h-5 w-5" />
              {isDone && <CheckCircle2 className="h-5 w-5 text-emerald-600" />}
            </div>
            <p className="mt-3 text-[13px] font-medium">{step.label}</p>
          </div>
        );
      })}
    </div>
  );
}

function SandboxSummaryCard({ selectedDatasets = [], sticky = false }) {
  const sandboxDataset = selectedDatasets.find((dataset) => dataset.sandbox_id);
  if (!sandboxDataset) return null;

  return (
    <Card
      className={`rounded-2xl border border-indigo-100 bg-indigo-50 shadow-sm ${sticky ? 'sticky top-4 z-20' : ''}`}
    >
      <CardContent className="p-4">
        <div className="mb-3 flex items-center justify-between gap-3">
          <div>
            <h3 className="text-[13px] font-semibold text-slate-900">Active Sandbox</h3>
            <p className="text-[11px] text-slate-600">This pipeline is running inside an isolated sandbox schema.</p>
          </div>
          <span className="rounded-full bg-emerald-100 px-3 py-1 text-[11px] font-medium text-emerald-700">
            {sandboxDataset.isolation_status || 'ISOLATED'}
          </span>
        </div>
        <div className="grid gap-4 text-[13px] md:grid-cols-4">
          <div className="min-w-0">
            <p className="text-[11px] font-medium text-indigo-700">Sandbox Schema</p>
            <p className="font-semibold text-slate-900 break-all leading-snug">{sandboxDataset.sandbox_schema || 'Not Available'}</p>
          </div>
          <div className="min-w-0">
            <p className="text-[11px] font-medium text-indigo-700">Owner</p>
            <p className="font-semibold text-slate-900 break-words leading-snug">{sandboxDataset.sandbox_owner || 'Not Available'}</p>
          </div>
          <div className="min-w-0">
            <p className="text-[11px] font-medium text-indigo-700">Project</p>
            <p className="font-semibold text-slate-900 break-words leading-snug">{sandboxDataset.project_id || 'Not Available'}</p>
          </div>
          <div className="min-w-0">
            <p className="text-[11px] font-medium text-indigo-700">Target</p>
            <p className="font-semibold text-slate-900 break-words leading-snug">{sandboxDataset.target_environment || 'Not Available'}</p>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

function SourceStep({ onNext, onDatasetUploaded, onMultipleDatasetsGenerated }) {
  const [uploading, setUploading] = useState(false);
  const [loadingDatasets, setLoadingDatasets] = useState(false);
  const [availableDatasets, setAvailableDatasets] = useState([]);
  const [uploadMessage, setUploadMessage] = useState(null);
  const [uploadError, setUploadError] = useState(null);
  const [selectedFileName, setSelectedFileName] = useState(null);
  const [selectedDatasetIdLocal, setSelectedDatasetIdLocal] = useState('');
  const [sandboxes, setSandboxes] = useState([]);
  const [selectedSandboxId, setSelectedSandboxId] = useState('');
  const [sandboxOwner, setSandboxOwner] = useState('');
  const [sandboxProjectId, setSandboxProjectId] = useState('');
  const [sandboxTargetEnvironment, setSandboxTargetEnvironment] = useState('DEV');
  const [sandboxMessage, setSandboxMessage] = useState('');
  const [sandboxError, setSandboxError] = useState('');
  const [sandboxCreating, setSandboxCreating] = useState(false);
  const [sourceDatabases, setSourceDatabases] = useState([]);
  const [selectedSourceDatabase, setSelectedSourceDatabase] = useState('');
  const [sourceTables, setSourceTables] = useState([]);
  const [selectedSourceTables, setSelectedSourceTables] = useState([]);
  const [sourceColumnsByTable, setSourceColumnsByTable] = useState({});
  const [selectedColumnsByTable, setSelectedColumnsByTable] = useState({});
  const [sourceRowCount, setSourceRowCount] = useState(100);
  const [rowCountByTable, setRowCountByTable] = useState({});
  const [sourceGenerating, setSourceGenerating] = useState(false);
  const [deletingDatasetId, setDeletingDatasetId] = useState('');

  const createSandbox = async () => {
    setSandboxMessage('');
    setSandboxError('');
    if (!sandboxOwner.trim()) { setSandboxError('Please enter sandbox owner.'); return; }
    if (!sandboxProjectId.trim()) { setSandboxError('Please enter project ID.'); return; }
    try {
      setSandboxCreating(true);
      const response = await axios.post(`${API_BASE_URL}/sandboxes`, {
        owner: sandboxOwner.trim(),
        project_id: sandboxProjectId.trim(),
        target_environment: sandboxTargetEnvironment,
        source_system: 'SQL Server PROD',
        source_database: 'DDB',
        source_schema: 'dbo',
        selected_tables: selectedSourceTables,
      });
      if (response.data.status === 'SUCCESS') {
        const sandbox = response.data.sandbox;
        setSandboxMessage(`Sandbox created: ${sandbox.sandbox_schema}. Isolation status: ${sandbox.isolation_status}`);
        setSelectedSandboxId(sandbox.sandbox_id);
        await fetchSandboxes();
        await fetchDatasets();
      } else {
        setSandboxError(response.data.message || 'Failed to create sandbox.');
      }
    } catch (error) {
      console.error('Sandbox create error:', error);
      setSandboxError(error.response?.data?.message || error.response?.data?.detail || error.message || 'Failed to create sandbox.');
    } finally {
      setSandboxCreating(false);
    }
  };

  const fetchSandboxes = async () => {
    try {
      const response = await axios.get(`${API_BASE_URL}/sandboxes`);
      if (response.data.status === 'SUCCESS') setSandboxes(response.data.sandboxes || []);
    } catch (error) {
      console.error('Failed to fetch sandboxes', error);
    }
  };

  const fetchDatasets = async () => {
    try {
      setLoadingDatasets(true);
      const response = await axios.get(`${API_BASE_URL}/datasets`);
      setAvailableDatasets(response.data.datasets || []);
      setLoadingDatasets(false);
    } catch (err) {
      console.error(err);
      setLoadingDatasets(false);
      setUploadError('Unable to load available datasets from backend.');
    }
  };

  const fetchSourceTables = async (database) => {
    try {
      const response = await axios.get(`${API_BASE_URL}/source-metadata/databricks/tables`, { params: { database } });
      setSourceTables(response.data.tables || []);
      setSelectedSourceTables([]);
      setSourceColumnsByTable({});
      setSelectedColumnsByTable({});
    } catch (err) {
      console.error(err);
      setUploadError('Unable to load tables for selected database.');
    }
  };

  const fetchSourceDatabases = async () => {
    try {
      const response = await axios.get(`${API_BASE_URL}/source-metadata/databricks/databases`);
      const databases = response.data.databases || [];
      setSourceDatabases(databases);
      if (databases.length > 0 && !selectedSourceDatabase) {
        setSelectedSourceDatabase(databases[0]);
        fetchSourceTables(databases[0]);
      }
    } catch (err) {
      console.error(err);
      setUploadError('Unable to load Databricks databases from backend.');
    }
  };

  useEffect(() => {
    fetchDatasets();
    fetchSourceDatabases();
    fetchSandboxes();
  }, []);

  const getSelectedSandbox = () => sandboxes.find((sandbox) => sandbox.sandbox_id === selectedSandboxId);

  const getSelectedSandboxMetadata = () => {
    const selectedSandbox = getSelectedSandbox();
    if (!selectedSandbox) return {};
    return {
      sandbox_id: selectedSandbox.sandbox_id,
      sandbox_schema: selectedSandbox.sandbox_schema,
      sandbox_owner: selectedSandbox.owner,
      project_id: selectedSandbox.project_id,
      target_environment: selectedSandbox.target_environment,
      isolation_status: selectedSandbox.isolation_status || 'ISOLATED',
    };
  };

  const handleSandboxChange = async (sandboxId) => {
    setSelectedSandboxId(sandboxId);
    setUploadMessage(null);
    setUploadError(null);
    if (!sandboxId) { setSelectedDatasetIdLocal(''); setSelectedFileName(null); return; }
    const selectedSandbox = sandboxes.find((sandbox) => sandbox.sandbox_id === sandboxId);
    if (selectedSandbox?.selected_tables?.length) {
      setSelectedSourceTables(selectedSandbox.selected_tables);
      selectedSandbox.selected_tables.forEach((tableName) => {
        setRowCountByTable((current) => ({ ...current, [tableName]: current[tableName] || sourceRowCount }));
        if (selectedSourceDatabase && !sourceColumnsByTable[tableName]) {
          fetchColumnsForTable(selectedSourceDatabase, tableName);
        }
      });
    }
    await fetchDatasets();
  };

  const handleDatasetReady = (responseData, displayName) => {
    setSelectedFileName(displayName);
    setSelectedDatasetIdLocal(responseData.dataset_id);
    onDatasetUploaded({
      ...responseData,
      ...getSelectedSandboxMetadata(),
      datasetId: responseData.dataset_id,
      filename: displayName,
      columns: Array.isArray(responseData.columns) ? responseData.columns : sampleColumns,
    });
    fetchDatasets();
  };

  const handleSelectExistingDataset = (datasetId) => {
    setSelectedDatasetIdLocal(datasetId);
    const selectedDataset = availableDatasets.find((dataset) => dataset.dataset_id === datasetId);
    if (!selectedDataset) { setUploadError('Selected dataset was not found.'); return; }
    setSelectedFileName(selectedDataset.filename);
    setUploadMessage(`Selected existing dataset: ${selectedDataset.filename}`);
    setUploadError(null);
    if (selectedDataset.sandbox_id) setSelectedSandboxId(selectedDataset.sandbox_id);
    const sandboxMetadata = selectedDataset.sandbox_id ? {} : getSelectedSandboxMetadata();
    onDatasetUploaded({
      ...selectedDataset,
      ...sandboxMetadata,
      datasetId: selectedDataset.dataset_id,
      filename: selectedDataset.filename,
      columns: Array.isArray(selectedDataset.columns) ? selectedDataset.columns : sampleColumns,
    });
  };

  const handleFileUpload = async (event) => {
    const file = event.target.files[0];
    if (!file) return;
    if (!file.name.endsWith('.csv')) { setUploadError('Please upload a CSV file.'); setUploadMessage(null); return; }
    try {
      setUploading(true);
      setUploadError(null);
      setUploadMessage(null);
      setSelectedFileName(file.name);
      const formData = new FormData();
      formData.append('file', file);
      const response = await axios.post(`${API_BASE_URL}/upload`, formData, { headers: { 'Content-Type': 'multipart/form-data' } });
      if (response.data.status === 'SUCCESS') {
        setUploadMessage(`Uploaded successfully: ${file.name}`);
        handleDatasetReady(response.data, file.name);
      } else {
        setUploadError(response.data.message || 'Upload failed.');
      }
      setUploading(false);
    } catch (err) {
      console.error(err);
      setUploading(false);
      setUploadError('Unable to upload file. Make sure FastAPI is running.');
    }
  };

  const fetchColumnsForTable = async (database, tableName) => {
    try {
      const response = await axios.get(`${API_BASE_URL}/source-metadata/databricks/columns`, { params: { database, table: tableName } });
      const columns = response.data.columns || [];
      setSourceColumnsByTable((current) => ({ ...current, [tableName]: columns }));
      setSelectedColumnsByTable((current) => ({ ...current, [tableName]: columns.map((column) => column.name) }));
    } catch (err) {
      console.error(err);
      setUploadError(`Unable to load columns for table ${tableName}.`);
    }
  };

  const toggleSourceTable = async (tableName) => {
    const alreadySelected = selectedSourceTables.includes(tableName);
    if (alreadySelected) {
      setSelectedSourceTables((current) => current.filter((table) => table !== tableName));
      setSelectedColumnsByTable((current) => { const updated = { ...current }; delete updated[tableName]; return updated; });
      setRowCountByTable((current) => { const updated = { ...current }; delete updated[tableName]; return updated; });
      return;
    }
    setSelectedSourceTables((current) => [...current, tableName]);
    setRowCountByTable((current) => ({ ...current, [tableName]: current[tableName] || sourceRowCount }));
    if (!sourceColumnsByTable[tableName]) await fetchColumnsForTable(selectedSourceDatabase, tableName);
  };

  const toggleSourceColumn = (tableName, columnName) => {
    setSelectedColumnsByTable((current) => {
      const currentColumns = current[tableName] || [];
      const alreadySelected = currentColumns.includes(columnName);
      return { ...current, [tableName]: alreadySelected ? currentColumns.filter((column) => column !== columnName) : [...currentColumns, columnName] };
    });
  };

  const generateFromExistingSource = async () => {
    try {
      setSourceGenerating(true);
      setUploadError(null);
      setUploadMessage(null);
      if (!selectedSandboxId) { setSourceGenerating(false); setUploadError('Please create or select a sandbox before generating source-based test data.'); return; }
      const selectedTablesPayload = selectedSourceTables.map((tableName) => ({
        table_name: tableName,
        selected_columns: selectedColumnsByTable[tableName] || [],
        row_count: Number(rowCountByTable[tableName] || sourceRowCount || 100),
      }));
      const hasEmptyColumnSelection = selectedTablesPayload.some((table) => table.selected_columns.length === 0);
      if (hasEmptyColumnSelection) { setSourceGenerating(false); setUploadError('Please select at least one column for every selected table.'); return; }
      const response = await axios.post(`${API_BASE_URL}/generate-test-data-from-source`, {
        source: 'databricks',
        database: selectedSourceDatabase,
        sandbox_id: selectedSandboxId || null,
        tables: selectedTablesPayload,
      });
      if (response.data.status === 'SUCCESS') {
        const generatedDatasets = response.data.datasets || [];
        setUploadMessage(response.data.message);
        if (generatedDatasets.length > 0) {
          onMultipleDatasetsGenerated(generatedDatasets);
          const firstDataset = generatedDatasets[0];
          setSelectedFileName(generatedDatasets.length === 1 ? firstDataset.filename : `${generatedDatasets.length} source tables generated`);
          setSelectedDatasetIdLocal(firstDataset.dataset_id);
        }
        fetchDatasets();
      } else {
        setUploadError(response.data.message || 'Source-based generation failed.');
      }
      setSourceGenerating(false);
    } catch (err) {
      console.error(err);
      setSourceGenerating(false);
      setUploadError('Unable to generate test data from source metadata.');
    }
  };

  const selectedDataset = availableDatasets.find((dataset) => dataset.dataset_id === selectedDatasetIdLocal);
  const selectedSandboxDatasets = selectedSandboxId ? availableDatasets.filter((dataset) => dataset.sandbox_id === selectedSandboxId) : [];

  const continueWithExistingSandboxData = () => {
    if (!selectedSandboxId) { setUploadError('Please select a sandbox first.'); return; }
    if (selectedSandboxDatasets.length === 0) { setUploadError('No generated datasets found for this sandbox. Please generate data once for the selected tables.'); return; }
    const firstDataset = selectedSandboxDatasets[0];
    setSelectedDatasetIdLocal(firstDataset.dataset_id);
    setSelectedFileName(selectedSandboxDatasets.length === 1 ? firstDataset.filename : `${selectedSandboxDatasets.length} existing sandbox tables selected`);
    setUploadMessage(`Loaded ${selectedSandboxDatasets.length} existing generated table(s) from this sandbox. You can continue to masking rules without regenerating data.`);
    setUploadError(null);
    onMultipleDatasetsGenerated(selectedSandboxDatasets);
  };

  const deleteSandboxDataset = async (dataset) => {
    if (!selectedSandboxId || !dataset?.dataset_id) { setUploadError('Please select a sandbox and dataset before deleting.'); return; }
    const tableLabel = dataset.table_name || dataset.filename || 'this table';
    const confirmed = window.confirm(`Delete generated data for ${tableLabel} from this sandbox? This removes it only from the selected sandbox.`);
    if (!confirmed) return;
    try {
      setDeletingDatasetId(dataset.dataset_id);
      setUploadMessage(null);
      setUploadError(null);
      const response = await axios.delete(`${API_BASE_URL}/sandboxes/${selectedSandboxId}/datasets/${dataset.dataset_id}`);
      if (response.data.status === 'SUCCESS') {
        setUploadMessage(response.data.message || `Deleted ${tableLabel} from this sandbox.`);
        if (selectedDatasetIdLocal === dataset.dataset_id) { setSelectedDatasetIdLocal(''); setSelectedFileName(null); }
        await fetchDatasets();
        await fetchSandboxes();
      } else {
        setUploadError(response.data.message || 'Unable to delete generated table data.');
      }
    } catch (err) {
      console.error('Delete sandbox dataset error:', err);
      setUploadError(err.response?.data?.message || err.response?.data?.detail || err.message || 'Unable to delete generated table data.');
    } finally {
      setDeletingDatasetId('');
    }
  };

  const canContinue = Boolean(selectedDatasetIdLocal) && Boolean(selectedSandboxId);

  return (
    <div className="space-y-5">
      <div className="grid gap-5 lg:grid-cols-[1.6fr_0.9fr]">
        <Card className="rounded-2xl shadow-sm">
          <CardContent className="p-6">
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="rounded-2xl bg-slate-100 p-3"><Database className="h-6 w-6 text-slate-700" /></div>
                <div>
                  <h2 className="text-base font-semibold text-slate-900">Source Dataset</h2>
                  <p className="text-[13px] text-slate-500">Select a sandbox first, then generate or select source data inside that isolated workspace.</p>
                </div>
              </div>
              <span className="rounded-full bg-slate-100 px-3 py-1 text-[11px] font-medium text-slate-600">Step 1 · Sandbox &amp; Source</span>
            </div>

            <div className="mt-6 grid gap-4 md:grid-cols-2">
              <div>
                <label className="text-[13px] font-medium text-slate-700">Source Connection</label>
                <select className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-[13px] outline-none">
                  <option>Databricks Unity Catalog</option>
                  <option>Local Uploaded CSV / Generated Test Data</option>
                  <option>PostgreSQL</option>
                  <option>Oracle</option>
                  <option>Azure SQL</option>
                </select>
              </div>
              <div>
                <div className="flex items-center justify-between gap-3">
                  <label className="text-[13px] font-medium text-slate-700">Existing Datasets</label>
                  <button onClick={fetchDatasets} className="text-[11px] font-medium text-slate-600 hover:text-slate-900">Refresh</button>
                </div>
                <select
                  value={selectedDatasetIdLocal}
                  onChange={(event) => handleSelectExistingDataset(event.target.value)}
                  className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-[13px] outline-none"
                >
                  <option value="">{loadingDatasets ? 'Loading datasets...' : selectedSandboxId ? 'Select existing data from this sandbox' : 'Select sandbox first to filter generated data'}</option>
                  {(selectedSandboxId ? selectedSandboxDatasets : availableDatasets).map((dataset) => (
                    <option key={dataset.dataset_id} value={dataset.dataset_id}>{dataset.filename}</option>
                  ))}
                </select>
              </div>
            </div>

            <div className="mt-6 rounded-2xl bg-slate-50 p-4">
              <p className="text-[13px] font-medium text-slate-900">Current Selection</p>
              {selectedFileName ? (
                <div className="mt-3 grid gap-3 text-[12px] text-slate-600 sm:grid-cols-1 xl:grid-cols-3">
                  <div className="min-w-0 rounded-xl bg-white/70 p-3 ring-1 ring-slate-100">
                    <p className="text-[10px] uppercase tracking-wide text-slate-400">Dataset</p>
                    <p className="mt-1 min-w-0 break-words text-[12px] font-semibold leading-5 text-slate-900" title={selectedFileName}>{selectedFileName}</p>
                  </div>
                  <div className="min-w-0 rounded-xl bg-white/70 p-3 ring-1 ring-slate-100">
                    <p className="text-[10px] uppercase tracking-wide text-slate-400">Source</p>
                    <p className="mt-1 min-w-0 break-words text-[12px] font-semibold leading-5 text-slate-900" title={selectedDataset?.source_type || 'current selection'}>{selectedDataset?.source_type || 'current selection'}</p>
                  </div>
                  <div className="min-w-0 rounded-xl bg-white/70 p-3 ring-1 ring-slate-100">
                    <p className="text-[10px] uppercase tracking-wide text-slate-400">Columns</p>
                    <p className="mt-1 text-[12px] font-semibold leading-5 text-slate-900">{selectedDataset?.columns?.length || 'Multiple tables'}</p>
                  </div>
                </div>
              ) : (
                <p className="mt-3 text-[13px] text-slate-500">No dataset selected yet.</p>
              )}
            </div>
          </CardContent>
        </Card>

        <Card className="rounded-2xl shadow-sm">
          <CardContent className="p-6">
            <div className="flex items-center gap-3">
              <div className="rounded-2xl bg-slate-100 p-3"><Upload className="h-6 w-6 text-slate-700" /></div>
              <div>
                <h3 className="text-base font-semibold text-slate-900">Quick CSV Upload</h3>
                <p className="text-[13px] text-slate-500">Small fallback option for one-off CSV testing.</p>
              </div>
            </div>
            <div className="mt-5 rounded-2xl border border-dashed border-slate-200 bg-slate-50 p-5 text-center">
              <p className="text-[13px] text-slate-500">Upload a CSV and let the backend detect schema.</p>
              <label className="mt-4 inline-flex cursor-pointer items-center justify-center rounded-xl border border-slate-300 bg-white px-4 py-2 text-[13px] font-medium text-slate-900 transition hover:bg-slate-50">
                {uploading ? 'Uploading...' : 'Choose CSV File'}
                <input type="file" accept=".csv" onChange={handleFileUpload} className="hidden" disabled={uploading} />
              </label>
            </div>
          </CardContent>
        </Card>
      </div>

      <Card className="rounded-3xl border border-indigo-100 bg-white shadow-sm">
        <CardContent className="p-6">
          <div className="mb-5 flex flex-col gap-2 md:flex-row md:items-center md:justify-between">
            <div>
              <h2 className="text-base font-semibold text-slate-900">Sandbox Manager</h2>
              <p className="text-[13px] text-slate-500">Required first step: every pipeline runs inside an isolated user/project schema.</p>
            </div>
            <span className="inline-flex w-fit items-center rounded-full bg-indigo-50 px-3 py-1 text-[11px] font-medium text-indigo-700">Required · Schema-Level Isolation</span>
          </div>

          <div className="grid gap-4 lg:grid-cols-4">
            <div>
              <label className="mb-1 block text-[11px] font-medium text-slate-600">Existing Sandbox</label>
              <select value={selectedSandboxId} onChange={(event) => handleSandboxChange(event.target.value)} className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-[13px] outline-none">
                <option value="">Select sandbox</option>
                {sandboxes.map((sandbox) => (
                  <option key={sandbox.sandbox_id} value={sandbox.sandbox_id}>{sandbox.sandbox_schema} — {sandbox.owner}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-medium text-slate-600">Owner</label>
              <input value={sandboxOwner} onChange={(event) => setSandboxOwner(event.target.value)} placeholder="person_A" className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-[13px] outline-none" />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-medium text-slate-600">Project ID</label>
              <input value={sandboxProjectId} onChange={(event) => setSandboxProjectId(event.target.value)} placeholder="Project_001" className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-[13px] outline-none" />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-medium text-slate-600">Target Environment</label>
              <select value={sandboxTargetEnvironment} onChange={(event) => setSandboxTargetEnvironment(event.target.value)} className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-[13px] outline-none">
                <option value="DEV">DEV</option>
                <option value="QA">QA</option>
                <option value="REGRESSION">REGRESSION</option>
                <option value="UAT">UAT</option>
              </select>
            </div>
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-3">
            <button type="button" onClick={createSandbox} disabled={sandboxCreating} className="rounded-xl bg-indigo-600 px-4 py-2 text-[13px] font-medium text-white hover:bg-indigo-700 disabled:cursor-not-allowed disabled:bg-slate-300">
              {sandboxCreating ? 'Creating...' : 'Create Sandbox'}
            </button>
            <button type="button" onClick={fetchSandboxes} className="rounded-xl border border-slate-200 px-4 py-2 text-[13px] font-medium text-slate-700 hover:bg-slate-50">Refresh Sandboxes</button>
            {selectedSandboxId ? (
              <span className="rounded-full bg-emerald-50 px-3 py-1 text-[11px] font-medium text-emerald-700">Sandbox selected</span>
            ) : (
              <span className="rounded-full bg-amber-50 px-3 py-1 text-[11px] font-medium text-amber-700">Required: create or select sandbox</span>
            )}
          </div>

          {sandboxMessage && <div className="mt-4 rounded-xl border border-emerald-100 bg-emerald-50 px-4 py-3 text-[13px] text-emerald-700">{sandboxMessage}</div>}
          {sandboxError && <div className="mt-4 rounded-xl border border-rose-100 bg-rose-50 px-4 py-3 text-[13px] text-rose-700">{sandboxError}</div>}
        </CardContent>
      </Card>

      {selectedSandboxId && (() => {
        const selectedSandbox = sandboxes.find((sandbox) => sandbox.sandbox_id === selectedSandboxId);
        if (!selectedSandbox) return null;
        return (
          <Card className="rounded-2xl border border-emerald-100 bg-emerald-50 shadow-sm">
            <CardContent className="p-4">
              <div className="grid gap-4 text-[13px] md:grid-cols-4">
                <div className="min-w-0"><p className="text-[11px] font-medium text-emerald-700">Sandbox Schema</p><p className="font-semibold text-slate-900 break-all leading-snug">{selectedSandbox.sandbox_schema}</p></div>
                <div className="min-w-0"><p className="text-[11px] font-medium text-emerald-700">Owner</p><p className="font-semibold text-slate-900 break-words leading-snug">{selectedSandbox.owner}</p></div>
                <div className="min-w-0"><p className="text-[11px] font-medium text-emerald-700">Project</p><p className="font-semibold text-slate-900 break-words leading-snug">{selectedSandbox.project_id}</p></div>
                <div className="min-w-0"><p className="text-[11px] font-medium text-emerald-700">Isolation</p><p className="font-semibold text-slate-900 break-words leading-snug">{selectedSandbox.isolation_status}</p></div>
              </div>
            </CardContent>
          </Card>
        );
      })()}

      {selectedSandboxId && (
        <Card className="rounded-2xl border border-slate-200 bg-white shadow-sm">
          <CardContent className="p-5">
            <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
              <div>
                <h3 className="text-[14px] font-semibold text-slate-900">Existing Generated Data in Selected Sandbox</h3>
                <p className="text-[13px] text-slate-500">Reuse data that was already generated for this sandbox, or delete table data that is no longer needed.</p>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <button type="button" onClick={fetchDatasets} className="rounded-xl border border-slate-200 px-4 py-2 text-[13px] font-medium text-slate-700 hover:bg-slate-50">Refresh Data</button>
                <button type="button" onClick={continueWithExistingSandboxData} disabled={selectedSandboxDatasets.length === 0} className="rounded-xl bg-slate-900 px-4 py-2 text-[13px] font-medium text-white hover:bg-slate-800 disabled:cursor-not-allowed disabled:bg-slate-300">Continue with Existing Data</button>
              </div>
            </div>

            {uploadMessage && <div className="mt-4 rounded-xl border border-emerald-100 bg-emerald-50 px-4 py-3 text-[13px] text-emerald-700">{uploadMessage}</div>}
            {uploadError && <div className="mt-4 rounded-xl border border-rose-100 bg-rose-50 px-4 py-3 text-[13px] text-rose-700">{uploadError}</div>}

            {selectedSandboxDatasets.length === 0 ? (
              <div className="mt-4 rounded-xl bg-amber-50 p-4 text-[13px] text-amber-800">No generated datasets are available for this sandbox yet. Select tables below and click Generate from Source once.</div>
            ) : (
              <div className="mt-4 overflow-x-auto rounded-2xl border border-slate-200">
                <table className="w-full min-w-[1100px] text-left text-[13px]">
                  <thead className="bg-slate-50 text-slate-600">
                    <tr>
                      <th className="px-4 py-3 font-medium">Table</th>
                      <th className="px-4 py-3 font-medium">Generated File</th>
                      <th className="px-4 py-3 font-medium">Rows</th>
                      <th className="px-4 py-3 font-medium">Columns</th>
                      <th className="px-4 py-3 font-medium">Sandbox Schema</th>
                      <th className="px-4 py-3 font-medium">Isolation</th>
                      <th className="px-4 py-3 font-medium text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {selectedSandboxDatasets.map((dataset) => (
                      <tr key={dataset.dataset_id} className="bg-white">
                        <td className="px-4 py-3 font-medium text-slate-900 break-words">{dataset.table_name || 'N/A'}</td>
                        <td className="px-4 py-3 text-slate-700 break-all">{dataset.filename}</td>
                        <td className="px-4 py-3 text-slate-700">{dataset.row_count || 'N/A'}</td>
                        <td className="px-4 py-3 text-slate-700">{dataset.columns?.length || 0}</td>
                        <td className="px-4 py-3 text-slate-700 break-all">{dataset.sandbox_schema || 'N/A'}</td>
                        <td className="px-4 py-3"><span className="rounded-full bg-emerald-50 px-3 py-1 text-[11px] font-medium text-emerald-700">{dataset.isolation_status || 'ISOLATED'}</span></td>
                        <td className="px-4 py-3 text-right">
                          <button type="button" onClick={() => deleteSandboxDataset(dataset)} disabled={deletingDatasetId === dataset.dataset_id} className="rounded-xl border border-rose-200 px-3 py-1.5 text-[11px] font-medium text-rose-700 hover:bg-rose-50 disabled:cursor-not-allowed disabled:opacity-50">
                            {deletingDatasetId === dataset.dataset_id ? 'Deleting...' : 'Delete'}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {!selectedSandboxId && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-[13px] text-amber-800">
          <p className="font-semibold">Sandbox required before source generation</p>
          <p className="mt-1">Create or select an isolated sandbox schema so this pipeline does not affect another user's work.</p>
        </div>
      )}

      <Card className="rounded-2xl shadow-sm">
        <CardContent className="p-6">
          <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
            <div>
              <h3 className="text-base font-semibold text-slate-900">Generate Test Data from Existing Source Tables</h3>
              <p className="text-[13px] text-slate-500">Choose backend source tables, select only required columns, and generate schema-driven test data inside the selected sandbox.</p>
            </div>
            <Button onClick={generateFromExistingSource} disabled={sourceGenerating || !selectedSandboxId || !selectedSourceDatabase || selectedSourceTables.length === 0} className="rounded-xl">
              {sourceGenerating ? 'Generating...' : 'Generate from Source'}
            </Button>
          </div>

          <div className="mt-6 grid gap-4 md:grid-cols-3">
            <div>
              <label className="text-[13px] font-medium text-slate-700">Source Connection</label>
              <select className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-[13px] outline-none"><option>Databricks</option></select>
            </div>
            <div>
              <label className="text-[13px] font-medium text-slate-700">Database / Catalog.Schema</label>
              <select value={selectedSourceDatabase} onChange={(event) => { setSelectedSourceDatabase(event.target.value); fetchSourceTables(event.target.value); }} className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-[13px] outline-none">
                <option value="">Select database</option>
                {sourceDatabases.map((database) => <option key={database} value={database}>{database}</option>)}
              </select>
            </div>
            <div>
              <label className="text-[13px] font-medium text-slate-700">Default Row Count</label>
              <input type="number" min="1" max="10000" value={sourceRowCount} onChange={(event) => setSourceRowCount(event.target.value)} className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-[13px] outline-none" />
            </div>
          </div>

          <div className="mt-6 grid gap-5 lg:grid-cols-[260px_1fr]">
            <div className="rounded-2xl border border-slate-200 p-4">
              <p className="text-[13px] font-semibold text-slate-900">Available Tables</p>
              <div className="mt-4 space-y-2">
                {sourceTables.length === 0 && <p className="text-[13px] text-slate-500">Select a database to load tables.</p>}
                {sourceTables.map((tableName) => (
                  <label key={tableName} className="flex cursor-pointer items-center gap-3 rounded-xl bg-slate-50 px-3 py-3 text-[13px] text-slate-700">
                    <input type="checkbox" checked={selectedSourceTables.includes(tableName)} onChange={() => toggleSourceTable(tableName)} />
                    {tableName}
                  </label>
                ))}
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 p-4">
              <p className="text-[13px] font-semibold text-slate-900">Column Selection</p>
              <div className="mt-4 space-y-5">
                {selectedSourceTables.length === 0 && <p className="text-[13px] text-slate-500">Select one or more tables to choose columns.</p>}
                {selectedSourceTables.map((tableName) => {
                  const columns = sourceColumnsByTable[tableName] || [];
                  const selectedColumns = selectedColumnsByTable[tableName] || [];
                  return (
                    <div key={tableName} className="rounded-2xl bg-slate-50 p-4">
                      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
                        <div>
                          <p className="font-medium text-slate-900">{tableName}</p>
                          <p className="text-[11px] text-slate-500">{selectedColumns.length} of {columns.length} columns selected</p>
                        </div>
                        <div className="flex items-center gap-2">
                          <label className="text-[11px] font-medium text-slate-600">Rows</label>
                          <input type="number" min="1" max="10000" value={rowCountByTable[tableName] || sourceRowCount} onChange={(event) => setRowCountByTable((current) => ({ ...current, [tableName]: event.target.value }))} className="w-24 rounded-lg border border-slate-200 bg-white px-3 py-1 text-[11px] outline-none" />
                        </div>
                        <div className="flex gap-2">
                          <button onClick={() => setSelectedColumnsByTable((current) => ({ ...current, [tableName]: columns.map((column) => column.name) }))} className="rounded-lg border border-slate-200 bg-white px-3 py-1 text-[11px] font-medium text-slate-700">Select All</button>
                          <button onClick={() => setSelectedColumnsByTable((current) => ({ ...current, [tableName]: [] }))} className="rounded-lg border border-slate-200 bg-white px-3 py-1 text-[11px] font-medium text-slate-700">Clear</button>
                        </div>
                      </div>
                      <div className="mt-4 grid gap-2 md:grid-cols-3">
                        {columns.map((column) => (
                          <label key={`${tableName}-${column.name}`} className="flex cursor-pointer items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-[11px] text-slate-700">
                            <input type="checkbox" checked={selectedColumns.includes(column.name)} onChange={() => toggleSourceColumn(tableName, column.name)} />
                            <span>{column.name}<span className="ml-1 text-slate-400">({column.type})</span></span>
                          </label>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {(selectedFileName || uploadMessage || uploadError) && (
        <Card className="rounded-2xl shadow-sm">
          <CardContent className="p-5">
            {selectedFileName && <p className="text-[13px] text-slate-600">Selected dataset: <span className="font-medium text-slate-900">{selectedFileName}</span></p>}
            {uploadMessage && <div className="mt-3 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-[13px] text-emerald-700">{uploadMessage}</div>}
            {uploadError && <div className="mt-3 rounded-xl border border-red-200 bg-red-50 p-3 text-[13px] text-red-700">{uploadError}</div>}
          </CardContent>
        </Card>
      )}

      <div className="flex flex-col items-end gap-2">
        {!canContinue && <p className="text-[11px] text-slate-500">Select a sandbox and generate/select a dataset to continue.</p>}
        <Button onClick={onNext} disabled={!canContinue} className="rounded-xl">
          Continue to Rule Configuration
          <ChevronRight className="ml-2 h-4 w-4" />
        </Button>
      </div>
    </div>
  );
}

function MultiTableRulesStep({ currentUser, selectedDatasets, onRulesChange, onNext }) {
  const isDeveloper = currentUser?.role === 'developer';
  const [adminLockedRules, setAdminLockedRules] = useState({});
  const [tables, setTables] = useState([]);

  useEffect(() => {
    const fetchAdminLockedRules = async () => {
      try {
        const response = await axios.get(`${API_BASE_URL}/admin-locked-rules`);
        const rulesMap = {};
        (response.data.rules || []).forEach((rule) => {
          if (rule.enabled) {
            rulesMap[rule.column.toLowerCase()] = { rule: rule.rule, lockedBy: rule.locked_by, reason: rule.reason, developerCanOverride: rule.developer_can_override };
          }
        });
        setAdminLockedRules(rulesMap);
      } catch (err) { console.error(err); }
    };
    fetchAdminLockedRules();
  }, []);

  const normalizeColumns = (columns) =>
    columns.map((col) => {
      const lockedRule = adminLockedRules[col.name?.toLowerCase()];
      if (isDeveloper && lockedRule && !lockedRule.developerCanOverride) {
        return { ...col, ai_suggested_rule: col.ai_suggested_rule || lockedRule.rule, rule: lockedRule.rule, override_allowed: false, admin_locked: true, locked_reason: lockedRule.reason, locked_by: lockedRule.lockedBy };
      }
      return { ...col, ai_suggested_rule: col.ai_suggested_rule || col.rule || 'No Masking', rule: col.rule || col.ai_suggested_rule || 'No Masking', override_allowed: col.override_allowed !== false, admin_locked: false };
    });

  useEffect(() => {
    const safeDatasets = Array.isArray(selectedDatasets) && selectedDatasets.length > 0
      ? selectedDatasets
      : [{ dataset_id: 'sample', filename: 'Sample Dataset', source_type: 'sample', columns: sampleColumns }];
    const normalizedTables = safeDatasets.map((dataset) => ({ ...dataset, columns: normalizeColumns(dataset.columns || sampleColumns) }));
    setTables(normalizedTables);
  }, [selectedDatasets, currentUser, adminLockedRules]);

  useEffect(() => {
    const rulesByDataset = {};
    tables.forEach((table) => {
      const rules = {};
      (table.columns || []).forEach((col) => { rules[col.name] = col.rule || 'No Masking'; });
      rulesByDataset[table.dataset_id] = rules;
    });
    onRulesChange(rulesByDataset);
  }, [tables, onRulesChange]);

  const updateRule = (datasetId, columnName, rule) => {
    setTables(tables.map((table) => {
      if (table.dataset_id !== datasetId) return table;
      return { ...table, columns: table.columns.map((col) => { if (col.name !== columnName) return col; if (isDeveloper && col.admin_locked) return col; return { ...col, rule }; }) };
    }));
  };

  const totalColumns = tables.reduce((count, table) => count + (table.columns?.length || 0), 0);
  const piiColumns = tables.reduce((count, table) => count + (table.columns || []).filter((col) => col.pii).length, 0);
  const adminLockedCount = tables.reduce((count, table) => count + (table.columns || []).filter((col) => col.admin_locked).length, 0);

  return (
    <div className="space-y-6">
      <Card className="rounded-2xl shadow-sm">
        <CardContent className="p-6">
          <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
            <div>
              <h2 className="text-base font-semibold text-slate-900">Multi-Table Masking Rule Assignment</h2>
              <p className="text-[13px] text-slate-500">Review masking rules for every selected or generated source table before execution.</p>
            </div>
          </div>

          <div className="mt-6 grid gap-4 md:grid-cols-4">
            <MetricCard icon={TableProperties} label="Tables" value={tables.length} helper="Selected/generated source tables" />
            <MetricCard icon={Tags} label="Total Columns" value={totalColumns} helper="Across all tables" />
            <MetricCard icon={AlertTriangle} label="PII Columns" value={piiColumns} helper="AI-classified sensitive fields" />
            <MetricCard icon={Lock} label="Admin Locked" value={adminLockedCount} helper="Developer cannot override" />
          </div>

          <div className="mt-6 space-y-6">
            {tables.map((table) => (
              <div key={table.dataset_id} className="overflow-hidden rounded-2xl border border-slate-200">
                <div className="flex flex-col gap-2 bg-slate-50 px-5 py-4 md:flex-row md:items-center md:justify-between">
                  <div>
                    <p className="font-semibold text-slate-900">{table.table_name || table.filename}</p>
                    <p className="text-[11px] text-slate-500">Dataset: {table.filename} · {table.columns?.length || 0} columns</p>
                  </div>
                  <span className="rounded-full bg-slate-900 px-3 py-1 text-[11px] font-medium text-white">{table.source_type || 'dataset'}</span>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[1100px] text-left text-[13px]">
                    <thead className="bg-white text-slate-600">
                      <tr>
                        <th className="px-4 py-3 font-medium">Column</th>
                        <th className="px-4 py-3 font-medium">Detected Type</th>
                        <th className="px-4 py-3 font-medium">Classification</th>
                        <th className="px-4 py-3 font-medium">AI Suggested Rule</th>
                        <th className="px-4 py-3 font-medium">Final Rule</th>
                        <th className="px-4 py-3 font-medium">Override Status</th>
                        <th className="px-4 py-3 font-medium">Lock Reason</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {(table.columns || []).map((col) => {
                        const isOverridden = col.rule !== col.ai_suggested_rule;
                        return (
                          <tr key={`${table.dataset_id}-${col.name}`} className="bg-white">
                            <td className="px-4 py-3 font-medium text-slate-900">{col.name}</td>
                            <td className="px-4 py-3 text-slate-600">{col.type || 'unknown'}</td>
                            <td className="px-4 py-3">
                              {col.pii ? (
                                <span className="inline-flex items-center rounded-full bg-amber-50 px-3 py-1 text-[11px] font-medium text-amber-700"><AlertTriangle className="mr-1 h-3 w-3" /> PII</span>
                              ) : (
                                <span className="inline-flex items-center rounded-full bg-slate-100 px-3 py-1 text-[11px] font-medium text-slate-600">Non-PII</span>
                              )}
                            </td>
                            <td className="px-4 py-3"><span className="inline-flex whitespace-nowrap rounded-full bg-slate-900 px-3 py-1 text-[11px] font-medium text-white">{col.ai_suggested_rule || 'No Masking'}</span></td>
                            <td className="px-4 py-3">
                              <select value={col.rule || 'No Masking'} disabled={isDeveloper && col.admin_locked} onChange={(e) => updateRule(table.dataset_id, col.name, e.target.value)} className={`w-full rounded-xl border border-slate-200 px-3 py-2 text-[13px] outline-none ${isDeveloper && col.admin_locked ? 'cursor-not-allowed bg-slate-100 text-slate-500' : 'bg-white'}`}>
                                <option>No Masking</option>
                                <option>Fake Value</option>
                                <option>Partial Masking</option>
                                <option>Date Shift</option>
                                <option>Hash</option>
                              </select>
                            </td>
                            <td className="px-4 py-3">
                              {col.admin_locked ? (
                                <span className="inline-flex items-center rounded-full bg-red-50 px-3 py-1 text-[11px] font-medium text-red-700"><Lock className="mr-1 h-3 w-3" />Admin Locked</span>
                              ) : isOverridden ? (
                                <span className="rounded-full bg-blue-50 px-3 py-1 text-[11px] font-medium text-blue-700">User Overridden</span>
                              ) : (
                                <span className="rounded-full bg-emerald-50 px-3 py-1 text-[11px] font-medium text-emerald-700">AI Accepted</span>
                              )}
                            </td>
                            <td className="px-4 py-3 text-[11px] text-slate-500">{col.admin_locked ? `${col.locked_by}: ${col.locked_reason}` : 'Override allowed'}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            ))}
          </div>

          <div className="mt-6 flex justify-end">
            <Button onClick={onNext} className="rounded-xl">Continue to Job Run<ChevronRight className="ml-2 h-4 w-4" /></Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

function PreRunValidationAgentCard({ validation, loading, error, onValidate }) {
  const [isExpanded, setIsExpanded] = useState(false);
  const [expandedChecks, setExpandedChecks] = useState({});
  const status = validation?.overall_status || 'PENDING';
  const statusStyles = { READY: 'border-emerald-200 bg-emerald-50 text-emerald-800', WARNING: 'border-amber-200 bg-amber-50 text-amber-800', BLOCKED: 'border-red-200 bg-red-50 text-red-800', PENDING: 'border-slate-200 bg-slate-50 text-slate-700' };
  const checkStyles = { PASSED: 'bg-emerald-50 text-emerald-700 border-emerald-100', WARNING: 'bg-amber-50 text-amber-700 border-amber-100', BLOCKED: 'bg-red-50 text-red-700 border-red-100' };
  const checks = validation?.checks || [];
  const blockedChecks = checks.filter((check) => check.status === 'BLOCKED').length;
  const warningChecks = checks.filter((check) => check.status === 'WARNING').length;
  const toggleCheck = (checkName) => setExpandedChecks((current) => ({ ...current, [checkName]: !current[checkName] }));

  return (
    <Card className="rounded-2xl border border-indigo-100 shadow-sm">
      <CardContent className="p-5">
        <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
          <button type="button" onClick={() => setIsExpanded((current) => !current)} className="flex flex-1 gap-3 text-left">
            <div className="h-fit rounded-2xl bg-indigo-50 p-3"><Shield className="h-5 w-5 text-indigo-700" /></div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-base font-semibold text-slate-900">Pre-Run Validation Agent</h2>
                {isExpanded ? <ChevronDown className="h-4 w-4 text-slate-500" /> : <ChevronRight className="h-4 w-4 text-slate-500" />}
              </div>
              <p className="mt-1 text-[13px] text-slate-500">Collapsed by default. Expand only when you want to inspect validation checks.</p>
              {validation?.summary && <p className="mt-2 line-clamp-2 text-[13px] font-medium text-slate-700">{validation.summary}</p>}
              {error && <p className="mt-2 text-[13px] font-medium text-red-700">{error}</p>}
            </div>
          </button>
          <div className="flex flex-wrap items-center gap-3 md:justify-end">
            <span className={`rounded-full border px-3 py-1 text-[11px] font-semibold ${statusStyles[status] || statusStyles.PENDING}`}>{loading ? 'VALIDATING' : status}</span>
            {validation && <span className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-[11px] font-medium text-slate-600">{blockedChecks} blocked · {warningChecks} warning</span>}
            <Button variant="outline" className="rounded-xl" disabled={loading} onClick={onValidate}>{loading ? 'Validating...' : 'Re-Validate'}</Button>
            <Button variant="outline" className="rounded-xl" onClick={() => setIsExpanded((current) => !current)}>{isExpanded ? 'Hide Details' : 'Show Details'}</Button>
          </div>
        </div>

        {isExpanded && (
          <div className="mt-5 border-t border-slate-100 pt-5">
            {error && <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-[13px] text-red-700">{error}</div>}
            {!error && !validation && <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-[13px] text-slate-600">Waiting to run pre-execution checks.</div>}
            {validation && (
              <>
                <div className={`rounded-xl border p-4 text-[13px] ${statusStyles[status] || statusStyles.PENDING}`}>{validation.summary}</div>
                <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
                  <div className="rounded-xl bg-slate-50 p-3"><p className="text-[11px] font-medium text-slate-500">Datasets</p><p className="mt-1 text-base font-semibold text-slate-900">{validation.metrics?.datasets_selected ?? 0}</p></div>
                  <div className="rounded-xl bg-slate-50 p-3"><p className="text-[11px] font-medium text-slate-500">Tables</p><p className="mt-1 text-base font-semibold text-slate-900">{validation.metrics?.tables_selected ?? 0}</p></div>
                  <div className="rounded-xl bg-slate-50 p-3"><p className="text-[11px] font-medium text-slate-500">PII Masked</p><p className="mt-1 text-base font-semibold text-slate-900">{(validation.metrics?.pii_columns_masked ?? 0)}/{validation.metrics?.pii_columns_detected ?? 0}</p></div>
                  <div className="rounded-xl bg-slate-50 p-3"><p className="text-[11px] font-medium text-slate-500">Admin Rules</p><p className="mt-1 text-base font-semibold text-slate-900">{validation.metrics?.admin_locked_rule_matches ?? 0}</p></div>
                  <div className="rounded-xl bg-slate-50 p-3"><p className="text-[11px] font-medium text-slate-500">Overlaps</p><p className="mt-1 text-base font-semibold text-slate-900">{validation.metrics?.overlap_sandboxes ?? 0}</p></div>
                </div>
                <div className="mt-5 space-y-3">
                  {checks.map((check) => {
                    const expanded = !!expandedChecks[check.name];
                    return (
                      <div key={check.name} className="rounded-xl border border-slate-200 bg-white">
                        <button type="button" onClick={() => toggleCheck(check.name)} className="flex w-full flex-col gap-3 p-4 text-left md:flex-row md:items-center md:justify-between">
                          <div className="flex min-w-0 items-center gap-2">
                            {expanded ? <ChevronDown className="h-4 w-4 shrink-0 text-slate-500" /> : <ChevronRight className="h-4 w-4 shrink-0 text-slate-500" />}
                            <p className="font-semibold text-slate-900">{check.name}</p>
                          </div>
                          <span className={`w-fit rounded-full border px-3 py-1 text-[11px] font-semibold ${checkStyles[check.status] || 'bg-slate-50 text-slate-700 border-slate-100'}`}>{check.status}</span>
                        </button>
                        {expanded && (
                          <div className="border-t border-slate-100 px-4 pb-4 pt-3">
                            <p className="text-[13px] text-slate-600">{check.message}</p>
                            {Array.isArray(check.details) && check.details.length > 0 && (
                              <div className="mt-3 max-h-36 overflow-auto rounded-lg bg-slate-50 p-3 text-[11px] text-slate-600">
                                <pre className="whitespace-pre-wrap break-words">{JSON.stringify(check.details, null, 2)}</pre>
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function RunStep({ currentUser, onNext, onJobCreated, maskingRules, datasetId, selectedDatasets }) {
  const [running, setRunning] = useState(false);
  const [complete, setComplete] = useState(false);
  const [jobId, setJobId] = useState(null);
  const [jobDetails, setJobDetails] = useState(null);
  const [error, setError] = useState(null);
  const [validationLoading, setValidationLoading] = useState(false);
  const [validationResult, setValidationResult] = useState(null);
  const [validationError, setValidationError] = useState(null);

  const selectedDatasetList = Array.isArray(selectedDatasets) && selectedDatasets.length > 0
    ? selectedDatasets
    : datasetId ? [{ dataset_id: datasetId, filename: 'Selected Dataset' }] : [];

  const isMultiTableRun = selectedDatasetList.length > 1;
  const sandboxContext = selectedDatasetList.find((dataset) => dataset.sandbox_id) || {};
  const totalRequestedRows = selectedDatasetList.reduce((total, dataset) => total + Number(dataset.row_count || 0), 0);
  const configuredRuleCount = selectedDatasetList.reduce((total, dataset) => {
    const datasetRules = maskingRules?.[dataset.dataset_id] || {};
    return total + Object.values(datasetRules).filter((rule) => rule && rule !== 'No Masking').length;
  }, 0);

  const validationDependency = `${selectedDatasetList.map((dataset) => dataset.dataset_id).join('|')}::${JSON.stringify(maskingRules || {})}`;

  const buildValidationPayload = () => ({
    datasets: selectedDatasetList.map((dataset) => ({ dataset_id: dataset.dataset_id, masking_rules: maskingRules?.[dataset.dataset_id] || {} })),
    user_role: currentUser?.role || 'developer',
  });

  const validatePreRun = async () => {
    if (selectedDatasetList.length === 0) { setValidationResult(null); setValidationError('Please select at least one dataset before validation.'); return null; }
    try {
      setValidationLoading(true);
      setValidationError(null);
      const response = await axios.post(`${API_BASE_URL}/agents/pre-run-validation`, buildValidationPayload());
      const validation = response.data.validation;
      setValidationResult(validation);
      return validation;
    } catch (err) {
      console.error('Pre-run validation error:', err);
      const message = err.response?.data?.message || err.response?.data?.detail || err.message || 'Unable to run pre-run validation agent.';
      setValidationError(message);
      return null;
    } finally {
      setValidationLoading(false);
    }
  };

  useEffect(() => {
    if (selectedDatasetList.length > 0) validatePreRun();
  }, [validationDependency]);

  const startRun = async () => {
    try {
      setRunning(true);
      setComplete(false);
      setError(null);
      setJobId(null);
      setJobDetails(null);
      if (selectedDatasetList.length === 0) { setRunning(false); setError('Please upload, generate, or select a dataset before running anonymization.'); return; }
      const missingSandboxContext = selectedDatasetList.some((dataset) => !dataset.sandbox_id);
      if (missingSandboxContext) { setRunning(false); setError('Sandbox context is missing. Please go back to Sandbox & Source and create/select a sandbox before running.'); return; }
      const validation = await validatePreRun();
      if (!validation) { setRunning(false); setError('Pre-run validation could not be completed. Please validate again before running.'); return; }
      if (!validation.can_run) { setRunning(false); setError(validation.summary || 'Pre-run validation blocked execution.'); return; }
      let runResponse;
      if (isMultiTableRun) {
        const datasetsPayload = selectedDatasetList.map((dataset) => ({ dataset_id: dataset.dataset_id, masking_rules: maskingRules?.[dataset.dataset_id] || {} }));
        runResponse = await axios.post(`${API_BASE_URL}/jobs/run-multiple`, { datasets: datasetsPayload, user_role: currentUser?.role || 'developer' });
      } else {
        const primaryDatasetId = selectedDatasetList[0].dataset_id;
        const rulesForSelectedDataset = primaryDatasetId && maskingRules?.[primaryDatasetId] ? maskingRules[primaryDatasetId] : maskingRules;
        runResponse = await axios.post(`${API_BASE_URL}/jobs/run`, { dataset_id: primaryDatasetId, masking_rules: rulesForSelectedDataset, user_role: currentUser?.role || 'developer' });
      }
      if (runResponse.data.status === 'FAILED') { setRunning(false); setError(runResponse.data.message || 'Job failed.'); return; }
      const newJobId = runResponse.data.job_id;
      setJobId(newJobId);
      onJobCreated(newJobId);
      const statusResponse = await axios.get(`${API_BASE_URL}/jobs/${newJobId}/status`);
      setJobDetails(statusResponse.data);
      setRunning(false);
      setComplete(true);
    } catch (err) {
      console.error(err);
      setRunning(false);
      setError('Unable to connect to backend. Make sure FastAPI is running on port 8000.');
    }
  };

  return (
    <div className="space-y-6">
      <PreRunValidationAgentCard validation={validationResult} loading={validationLoading} error={validationError} onValidate={validatePreRun} />

      <div className="grid gap-5 lg:grid-cols-3">
        <Card className="rounded-2xl shadow-sm lg:col-span-2">
          <CardContent className="p-6">
            <h2 className="text-base font-semibold text-slate-900">Run Anonymization Job</h2>
            <p className="mt-1 text-[13px] text-slate-500">Submit one dataset or multiple generated source tables to the FastAPI execution layer.</p>

            <div className="mt-5 rounded-2xl border border-slate-200 bg-white p-4">
              <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
                <div>
                  <p className="text-[13px] font-semibold text-slate-900">Execution Scope</p>
                  <p className="mt-1 text-[11px] text-slate-500">{isMultiTableRun ? `${selectedDatasetList.length} source tables will be anonymized in one multi-table job.` : 'One dataset will be anonymized.'}</p>
                </div>
                <span className="rounded-full bg-slate-900 px-3 py-1 text-[11px] font-medium text-white">{isMultiTableRun ? 'Multi-table run' : 'Single-table run'}</span>
              </div>
              <div className="mt-4 grid gap-2 md:grid-cols-2">
                {selectedDatasetList.map((dataset) => (
                  <div key={dataset.dataset_id} className="rounded-xl bg-slate-50 px-4 py-3 text-[13px] text-slate-700">
                    <p className="font-medium text-slate-900">{dataset.table_name || dataset.filename || dataset.dataset_id}</p>
                    <p className="mt-1 text-[11px] text-slate-500 break-all">{dataset.dataset_id}</p>
                  </div>
                ))}
              </div>
            </div>

            <div className="mt-6 rounded-2xl bg-slate-50 p-5">
              <div className="flex items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <div className="rounded-2xl bg-white p-3 shadow-sm">
                    {complete ? <CheckCircle2 className="h-6 w-6 text-emerald-600" /> : running ? <Clock className="h-6 w-6 text-slate-700" /> : <Play className="h-6 w-6 text-slate-700" />}
                  </div>
                  <div>
                    <p className="font-semibold text-slate-900">{complete ? 'Job Completed' : running ? 'Job Running' : 'Ready to Run'}</p>
                    <p className="text-[13px] text-slate-500">{complete ? 'Backend completed anonymization for the selected table scope.' : running ? 'Submitting request to FastAPI backend.' : 'Review configuration and start anonymization.'}</p>
                  </div>
                </div>
                <Button onClick={startRun} disabled={running || validationLoading || selectedDatasetList.some((dataset) => !dataset.sandbox_id) || validationResult?.can_run === false} className="rounded-xl">
                  {running ? 'Running...' : 'Start Job'}
                </Button>
              </div>

              {running && (
                <div className="mt-6 h-3 overflow-hidden rounded-full bg-slate-200">
                  <motion.div className="h-full rounded-full bg-slate-900" initial={{ width: '5%' }} animate={{ width: '78%' }} transition={{ duration: 1.6 }} />
                </div>
              )}

              {jobId && <div className="mt-5 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-[13px] text-emerald-800"><p className="font-medium">Job submitted successfully</p><p className="mt-1 break-all">Job ID: {jobId}</p></div>}
              {error && <div className="mt-5 rounded-xl border border-red-200 bg-red-50 p-4 text-[13px] text-red-700">{error}</div>}
            </div>

            <div className="mt-6 grid gap-4 md:grid-cols-3">
              <MetricCard icon={TableProperties} label="Tables Processed" value={jobDetails ? jobDetails.tables_processed : 'Pending'} helper={isMultiTableRun ? 'Multi-table execution' : 'Single dataset'} />
              <MetricCard icon={Database} label="Rows Processed" value={jobDetails ? jobDetails.rows_processed.toLocaleString() : 'Pending'} helper={jobDetails?.dataset_name || 'Selected dataset(s)'} />
              <MetricCard icon={Lock} label="Columns Masked" value={jobDetails ? jobDetails.columns_masked : 'Pending'} helper="PII fields protected" />
              <MetricCard icon={Activity} label="Execution Mode" value={jobDetails ? 'Databricks' : 'Ready'} helper={jobDetails ? jobDetails.execution_mode : 'Waiting to submit'} />
              <MetricCard icon={Clock} label="Job Started At" value={jobDetails?.job_started_at ? new Date(jobDetails.job_started_at).toLocaleTimeString() : 'Pending'} helper={jobDetails?.job_started_at ? new Date(jobDetails.job_started_at).toLocaleDateString() : 'Waiting to start'} />
              <MetricCard icon={CheckCircle2} label="Duration" value={jobDetails?.duration_seconds !== undefined ? `${jobDetails.duration_seconds}s` : 'Pending'} helper="Total execution time" />
            </div>

            {complete && (
              <div className="mt-6 flex justify-end">
                <Button onClick={onNext} className="rounded-xl">Review Output<ChevronRight className="ml-2 h-4 w-4" /></Button>
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="rounded-2xl shadow-sm">
          <CardContent className="p-6">
            <h3 className="font-semibold text-slate-900">Pre-Run Summary</h3>
            <p className="mt-1 text-[13px] text-slate-500">Final checkpoint before submitting the isolated sandbox execution.</p>
            <div className="mt-5 space-y-3 text-[13px]">
              <div className="rounded-xl bg-slate-50 p-4"><p className="text-[11px] font-medium uppercase tracking-wide text-slate-400">Sandbox</p><p className="mt-1 font-semibold text-slate-900">{sandboxContext.sandbox_schema || 'No sandbox metadata'}</p></div>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-1">
                <div className="rounded-xl bg-slate-50 p-4"><p className="text-[11px] font-medium uppercase tracking-wide text-slate-400">Tables</p><p className="mt-1 text-lg font-semibold text-slate-900">{selectedDatasetList.length}</p></div>
                <div className="rounded-xl bg-slate-50 p-4"><p className="text-[11px] font-medium uppercase tracking-wide text-slate-400">Rows Requested</p><p className="mt-1 text-lg font-semibold text-slate-900">{totalRequestedRows > 0 ? totalRequestedRows.toLocaleString() : 'Runtime'}</p></div>
                <div className="rounded-xl bg-slate-50 p-4"><p className="text-[11px] font-medium uppercase tracking-wide text-slate-400">Masked Columns</p><p className="mt-1 text-lg font-semibold text-slate-900">{configuredRuleCount}</p></div>
                <div className="rounded-xl bg-slate-50 p-4"><p className="text-[11px] font-medium uppercase tracking-wide text-slate-400">Target</p><p className="mt-1 font-semibold text-slate-900">{sandboxContext.target_environment || 'Not Available'}</p></div>
              </div>
              <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-emerald-800">Changes are scoped by sandbox_id and sandbox_schema, so overlapping tables in other sandboxes are not affected.</div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function PreviewTable({ title, rows, warning = false }) {
  if (!Array.isArray(rows) || rows.length === 0) {
    return (
      <Card className="rounded-2xl shadow-sm">
        <CardContent className="p-6">
          <h2 className="text-base font-semibold text-slate-900">{title}</h2>
          <p className="mt-3 text-[13px] text-slate-500">No preview rows available.</p>
        </CardContent>
      </Card>
    );
  }
  const headers = Array.from(new Set(rows.flatMap((row) => Object.keys(row))));
  return (
    <Card className="rounded-2xl shadow-sm">
      <CardContent className="p-6">
        <div className="mb-4 flex items-center justify-between gap-3">
          <h2 className="text-base font-semibold text-slate-900">{title}</h2>
          {warning ? (
            <span className="inline-flex items-center rounded-full bg-amber-50 px-3 py-1 text-[11px] font-medium text-amber-700"><AlertTriangle className="mr-1 h-3 w-3" /> Contains PII</span>
          ) : (
            <span className="inline-flex items-center rounded-full bg-emerald-50 px-3 py-1 text-[11px] font-medium text-emerald-700"><CheckCircle2 className="mr-1 h-3 w-3" /> Masked</span>
          )}
        </div>
        <div className="overflow-x-auto rounded-2xl border border-slate-200">
          <table className="w-full min-w-[760px] text-left text-[11px]">
            <thead className="bg-slate-50 text-slate-600">
              <tr>{headers.map((header) => <th key={header} className="px-3 py-3 font-medium">{header}</th>)}</tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rows.map((row, index) => (
                <tr key={index}>
                  {headers.map((header) => <td key={header} className="px-3 py-3 text-slate-700">{row[header] === undefined || row[header] === null ? '—' : String(row[header])}</td>)}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </CardContent>
    </Card>
  );
}

function ReviewStep({ jobId, selectedDatasets = [] }) {
  const [previewData, setPreviewData] = useState(null);
  const [auditData, setAuditData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    const fetchReviewData = async () => {
      if (!jobId) { setError('No job ID found. Please run an anonymization job first.'); return; }
      try {
        setLoading(true);
        setError(null);
        const previewResponse = await axios.get(`${API_BASE_URL}/jobs/${jobId}/preview`);
        const auditResponse = await axios.get(`${API_BASE_URL}/jobs/${jobId}/audit`);
        setPreviewData(previewResponse.data);
        setAuditData(auditResponse.data.audit);
        setLoading(false);
      } catch (err) {
        console.error(err);
        setLoading(false);
        setError('Unable to fetch review data from backend.');
      }
    };
    fetchReviewData();
  }, [jobId]);

  if (loading) return <Card className="rounded-2xl shadow-sm"><CardContent className="p-6"><p className="text-[13px] text-slate-600">Loading preview and audit data...</p></CardContent></Card>;
  if (error) return <Card className="rounded-2xl shadow-sm"><CardContent className="p-6"><div className="rounded-xl border border-red-200 bg-red-50 p-4 text-[13px] text-red-700">{error}</div></CardContent></Card>;
  if (!previewData || !auditData) return null;

  const groupRowsByTable = (rows) => {
    const grouped = {};
    (rows || []).forEach((row) => {
      const tableName = row._table || 'Output Preview';
      if (!grouped[tableName]) grouped[tableName] = [];
      grouped[tableName].push(row);
    });
    return grouped;
  };

  const beforeGroups = groupRowsByTable(previewData.before);
  const afterGroups = groupRowsByTable(previewData.after);
  const tableNames = Array.from(new Set([...Object.keys(beforeGroups), ...Object.keys(afterGroups)]));

  const auditRows = [
    { metric: 'Total rows processed', value: auditData.total_rows_processed.toLocaleString() },
    { metric: 'Tables processed', value: auditData.tables_processed },
    { metric: 'PII columns masked', value: auditData.pii_columns_masked },
    { metric: 'Rules applied', value: auditData.rules_applied.join(', ') },
    { metric: 'Output target', value: auditData.output_target },
    { metric: 'Run status', value: auditData.run_status },
    { metric: 'Execution mode', value: auditData.execution_mode },
  ];

  return (
    <div className="space-y-5">
      <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-[13px] text-emerald-800">
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div>
            <p className="font-medium">Review data loaded from FastAPI backend</p>
            <p className="mt-1 break-all">Job ID: {jobId}</p>
          </div>
          <a href={`${API_BASE_URL}/download/masked-output/${jobId}`} download className="inline-flex items-center justify-center rounded-xl bg-slate-900 px-4 py-2 text-[13px] font-medium text-white transition hover:bg-slate-800">Download Masked CSV</a>
        </div>
      </div>

      <div className="space-y-6">
        {tableNames.map((tableName) => (
          <div key={tableName} className="space-y-4">
            <div className="rounded-2xl bg-slate-900 px-5 py-3 text-white"><p className="text-[13px] font-semibold">Table: {tableName}</p></div>
            <div className="grid gap-5 lg:grid-cols-2">
              <PreviewTable title="Before Anonymization" rows={beforeGroups[tableName] || []} warning />
              <PreviewTable title="After Anonymization" rows={afterGroups[tableName] || []} />
            </div>
          </div>
        ))}
      </div>

      <Card className="rounded-2xl shadow-sm">
        <CardContent className="p-6">
          <div className="flex items-center gap-3">
            <div className="rounded-2xl bg-slate-100 p-3"><FileText className="h-5 w-5 text-slate-700" /></div>
            <div>
              <h2 className="text-base font-semibold text-slate-900">Audit Summary</h2>
              <p className="text-[13px] text-slate-500">Generated by backend after anonymization run.</p>
            </div>
          </div>
          <div className="mt-6 overflow-hidden rounded-2xl border border-slate-200">
            <table className="w-full text-left text-[13px]">
              <tbody className="divide-y divide-slate-100">
                {auditRows.map((row) => (
                  <tr key={row.metric}>
                    <td className="bg-slate-50 px-4 py-3 font-medium text-slate-700">{row.metric}</td>
                    <td className="px-4 py-3 text-slate-900">{row.value}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

export default function CreatePipelinePage() {
  const { currentUser } = useAuth();
  const [activeStep, setActiveStep] = useState(1);
  const [currentJobId, setCurrentJobId] = useState(null);
  const [maskingRules, setMaskingRules] = useState({});
  const [selectedDatasetId, setSelectedDatasetId] = useState(null);
  const [selectedDatasets, setSelectedDatasets] = useState([]);
  const [detectedColumns, setDetectedColumns] = useState(sampleColumns);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Pipeline Workspace"
        description="Create an isolated sandbox workspace, select source tables, configure masking rules, run anonymization, and review masked outputs."
        icon={Play}
      />

      <WorkflowProgress activeStep={activeStep} />
      <Stepper activeStep={activeStep} />
      <SandboxSummaryCard selectedDatasets={selectedDatasets} sticky />

      <div className="flex flex-col gap-3 rounded-2xl bg-white p-4 shadow-sm md:flex-row md:items-center md:justify-between">
        <div>
          <p className="text-[13px] font-medium text-slate-900">Pipeline Navigation</p>
          <p className="text-[11px] text-slate-500">Move between extraction, anonymization, execution, and validation.</p>
        </div>
        <div className="flex gap-3">
          <Button variant="outline" className="rounded-xl" disabled={activeStep === 1} onClick={() => setActiveStep((step) => Math.max(1, step - 1))}>Back</Button>
          <Button variant="outline" className="rounded-xl" onClick={() => { setActiveStep(1); setCurrentJobId(null); setSelectedDatasetId(null); setSelectedDatasets([]); setDetectedColumns(sampleColumns); setMaskingRules({}); }}>Reset Pipeline</Button>
        </div>
      </div>

      <motion.div key={activeStep} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3 }}>
        {activeStep === 1 && (
          <SourceStep
            onDatasetUploaded={(datasetInfo) => {
              const { datasetId, columns, filename, ...datasetMetadata } = datasetInfo;
              const safeColumns = Array.isArray(columns) ? columns : sampleColumns;
              setSelectedDatasetId(datasetId);
              setSelectedDatasets([{ ...datasetMetadata, dataset_id: datasetId, filename: filename || datasetMetadata.filename || 'Selected Dataset', source_type: datasetMetadata.source_type || 'selected_dataset', columns: safeColumns }]);
              setDetectedColumns(safeColumns);
              const selectedRules = {};
              safeColumns.forEach((col) => { selectedRules[col.name] = col.rule || 'No Masking'; });
              setMaskingRules({ [datasetId]: selectedRules });
            }}
            onMultipleDatasetsGenerated={(datasets) => {
              const safeDatasets = Array.isArray(datasets) ? datasets : [];
              setSelectedDatasets(safeDatasets);
              if (safeDatasets.length > 0) { setSelectedDatasetId(safeDatasets[0].dataset_id); setDetectedColumns(safeDatasets[0].columns || sampleColumns); }
              const rulesByDataset = {};
              safeDatasets.forEach((dataset) => {
                const rules = {};
                (dataset.columns || []).forEach((col) => { rules[col.name] = col.rule || 'No Masking'; });
                rulesByDataset[dataset.dataset_id] = rules;
              });
              setMaskingRules(rulesByDataset);
            }}
            onNext={() => setActiveStep(2)}
          />
        )}
        {activeStep === 2 && (
          <MultiTableRulesStep
            currentUser={currentUser}
            selectedDatasets={selectedDatasets}
            onRulesChange={(rules) => setMaskingRules(rules)}
            onNext={() => setActiveStep(3)}
          />
        )}
        {activeStep === 3 && (
          <RunStep
            currentUser={currentUser}
            datasetId={selectedDatasetId}
            selectedDatasets={selectedDatasets}
            maskingRules={maskingRules}
            onJobCreated={(jobId) => setCurrentJobId(jobId)}
            onNext={() => setActiveStep(4)}
          />
        )}
        {activeStep === 4 && <ReviewStep jobId={currentJobId} selectedDatasets={selectedDatasets} />}
      </motion.div>
    </div>
  );
}
