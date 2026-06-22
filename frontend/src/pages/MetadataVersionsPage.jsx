import { useEffect, useState } from 'react';
import axios from 'axios';
import { History, Briefcase, Database } from 'lucide-react';
import { Card, CardContent } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { MetricCard } from '../components/ui/MetricCard';
import { PageHeader } from '../components/ui/PageHeader';
import { API_BASE_URL } from '../lib/constants';

export default function MetadataVersionsPage() {
  const [sandboxes, setSandboxes] = useState([]);
  const [versions, setVersions] = useState([]);
  const [sourceDatabases, setSourceDatabases] = useState([]);
  const [selectedSandboxId, setSelectedSandboxId] = useState('');
  const [sourceMetadataDatabase, setSourceMetadataDatabase] = useState('healthcare_catalog.patient_schema');
  const [selectedTablesText, setSelectedTablesText] = useState('');
  const [versionLabel, setVersionLabel] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [creating, setCreating] = useState(false);
  const [validationVersionId, setValidationVersionId] = useState('');
  const [driftMode, setDriftMode] = useState('additive');
  const [validationResult, setValidationResult] = useState(null);
  const [validating, setValidating] = useState(false);
  const [successorCreating, setSuccessorCreating] = useState(false);

  const selectedSandbox = sandboxes.find((sandbox) => sandbox.sandbox_id === selectedSandboxId);

  const fetchMetadataWorkspace = async () => {
    try {
      const [sandboxResponse, versionResponse, databaseResponse] = await Promise.all([
        axios.get(`${API_BASE_URL}/sandboxes`),
        axios.get(`${API_BASE_URL}/metadata/versions`),
        axios.get(`${API_BASE_URL}/source-metadata/databricks/databases`),
      ]);

      if (sandboxResponse.data.status === 'SUCCESS') {
        setSandboxes(sandboxResponse.data.sandboxes || []);
      }
      if (versionResponse.data.status === 'SUCCESS') {
        setVersions(versionResponse.data.versions || []);
      }
      if (databaseResponse.data.status === 'SUCCESS') {
        const databases = databaseResponse.data.databases || [];
        setSourceDatabases(databases);
        if (databases.length > 0 && !databases.includes(sourceMetadataDatabase)) {
          setSourceMetadataDatabase(databases[0]);
        }
      }
    } catch (err) {
      console.error(err);
      setError('Unable to load metadata version workspace.');
    }
  };

  useEffect(() => {
    fetchMetadataWorkspace();
  }, []);

  useEffect(() => {
    const sandbox = sandboxes.find((item) => item.sandbox_id === selectedSandboxId);
    if (sandbox) {
      setSelectedTablesText((sandbox.selected_tables || []).join(', '));
    }
  }, [selectedSandboxId, sandboxes]);

  const createMetadataVersion = async () => {
    setMessage('');
    setError('');
    setValidationResult(null);

    if (!selectedSandboxId) {
      setError('Please select a sandbox/project first.');
      return;
    }

    const selectedTables = selectedTablesText
      .split(',')
      .map((table) => table.trim())
      .filter(Boolean);

    if (selectedTables.length === 0) {
      setError('Please enter at least one table for the metadata version.');
      return;
    }

    try {
      setCreating(true);
      const response = await axios.post(`${API_BASE_URL}/metadata/versions/from-sandbox`, {
        sandbox_id: selectedSandboxId,
        source_metadata_database: sourceMetadataDatabase,
        selected_tables: selectedTables,
        version_label: versionLabel.trim() || null,
        change_summary: 'Project-specific source metadata snapshot created from sandbox.',
      });

      if (response.data.status === 'SUCCESS') {
        setMessage(
          `Created metadata ${response.data.version.version_label} for ${response.data.version.project_id} and linked it to ${response.data.version.sandbox_schema}.`
        );
        setVersionLabel('');
        setValidationVersionId(response.data.version.metadata_version_id);
        await fetchMetadataWorkspace();
      } else {
        setError(response.data.message || 'Failed to create metadata version.');
      }
    } catch (err) {
      console.error(err);
      setError(err.response?.data?.message || err.message || 'Failed to create metadata version.');
    } finally {
      setCreating(false);
    }
  };

  const validateDrift = async () => {
    setMessage('');
    setError('');

    if (!validationVersionId) {
      setError('Please select a metadata version to validate.');
      return;
    }

    try {
      setValidating(true);
      const response = await axios.post(
        `${API_BASE_URL}/metadata/versions/${validationVersionId}/validate-drift`,
        { drift_mode: driftMode }
      );

      if (response.data.status === 'SUCCESS') {
        setValidationResult(response.data);
      } else {
        setError(response.data.message || 'Failed to validate schema drift.');
      }
    } catch (err) {
      console.error(err);
      setError(err.response?.data?.message || err.message || 'Failed to validate schema drift.');
    } finally {
      setValidating(false);
    }
  };

  const createSuccessorVersion = async () => {
    if (!validationVersionId) return;

    try {
      setSuccessorCreating(true);
      const response = await axios.post(
        `${API_BASE_URL}/metadata/versions/${validationVersionId}/create-successor`,
        {
          drift_mode: driftMode,
          change_summary: 'Successor metadata version created after schema drift mitigation.',
        }
      );

      if (response.data.status === 'SUCCESS') {
        setMessage(
          `Created successor metadata ${response.data.new_version.version_label}. Previous version is preserved.`
        );
        setValidationVersionId(response.data.new_version.metadata_version_id);
        setValidationResult(null);
        await fetchMetadataWorkspace();
      } else {
        setError(response.data.message || 'Failed to create successor version.');
      }
    } catch (err) {
      console.error(err);
      setError(err.response?.data?.message || err.message || 'Failed to create successor version.');
    } finally {
      setSuccessorCreating(false);
    }
  };

  const activeVersions = versions.filter((version) => version.status === 'ACTIVE').length;
  const totalProjects = new Set(versions.map((version) => version.project_id).filter(Boolean)).size;
  const totalColumns = versions.reduce((sum, version) => sum + (version.column_count || 0), 0);

  const statusBadgeClass = (status) => {
    if (status === 'BLOCKED') return 'bg-rose-50 text-rose-700';
    if (status === 'WARNING') return 'bg-amber-50 text-amber-700';
    if (status === 'PASSED' || status === 'READY') return 'bg-emerald-50 text-emerald-700';
    return 'bg-slate-100 text-slate-600';
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Metadata Versions"
        description="Show how different projects work on different versions of the same source metadata while preserving sandbox isolation and schema drift controls."
        icon={History}
      />

      <div className="grid gap-4 md:grid-cols-3">
        <MetricCard icon={History} label="Metadata Versions" value={versions.length} helper="All saved source metadata snapshots" />
        <MetricCard icon={Briefcase} label="Projects Covered" value={totalProjects} helper="Independent project-level versions" />
        <MetricCard icon={Database} label="Columns Versioned" value={totalColumns} helper="Columns captured across versions" />
      </div>

      <Card className="rounded-3xl shadow-sm">
        <CardContent className="p-6">
          <div className="mb-5 flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
            <div>
              <h2 className="text-base font-semibold text-slate-900">Project-Based Source Metadata Versioning</h2>
              <p className="mt-1 max-w-4xl text-[13px] text-slate-500">
                Each project/sandbox can hold its own source metadata version. Project #1 can run V1, Project #2 can run V2, and Project #3 can run V3, even when the selected tables overlap. Changes are scoped to the sandbox and version, not the shared source table.
              </p>
            </div>
            <span className="rounded-full bg-indigo-50 px-3 py-1 text-[11px] font-medium text-indigo-700">
              Versioned Metadata Repository
            </span>
          </div>

          <div className="grid gap-4 lg:grid-cols-4">
            <div>
              <label className="mb-1 block text-[11px] font-medium text-slate-600">Project Sandbox</label>
              <select
                value={selectedSandboxId}
                onChange={(event) => setSelectedSandboxId(event.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-[13px] outline-none"
              >
                <option value="">Select sandbox</option>
                {sandboxes.map((sandbox) => (
                  <option key={sandbox.sandbox_id} value={sandbox.sandbox_id}>
                    {sandbox.project_id} — {sandbox.sandbox_schema}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-medium text-slate-600">Source Metadata</label>
              <select
                value={sourceMetadataDatabase}
                onChange={(event) => setSourceMetadataDatabase(event.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-[13px] outline-none"
              >
                {sourceDatabases.map((database) => (
                  <option key={database} value={database}>{database}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-medium text-slate-600">Version Label</label>
              <input
                value={versionLabel}
                onChange={(event) => setVersionLabel(event.target.value)}
                placeholder="Auto, e.g. V1"
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-[13px] outline-none"
              />
            </div>

            <div className="flex items-end">
              <Button
                onClick={createMetadataVersion}
                disabled={creating}
                className="w-full rounded-xl bg-indigo-600 hover:bg-indigo-700"
              >
                {creating ? 'Creating...' : 'Create Metadata Version'}
              </Button>
            </div>
          </div>

          <div className="mt-4">
            <label className="mb-1 block text-[11px] font-medium text-slate-600">Tables in this metadata version</label>
            <textarea
              value={selectedTablesText}
              onChange={(event) => setSelectedTablesText(event.target.value)}
              rows={2}
              placeholder="patient_records, appointments, insurance_claims"
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-[13px] outline-none"
            />
            {selectedSandbox && (
              <p className="mt-2 text-[11px] text-slate-500">
                Active sandbox: <span className="font-semibold text-slate-700">{selectedSandbox.sandbox_schema}</span> · Owner: {selectedSandbox.owner} · Target: {selectedSandbox.target_environment}
              </p>
            )}
          </div>

          {message && (
            <div className="mt-4 rounded-xl border border-emerald-100 bg-emerald-50 px-4 py-3 text-[13px] text-emerald-700">
              {message}
            </div>
          )}
          {error && (
            <div className="mt-4 rounded-xl border border-rose-100 bg-rose-50 px-4 py-3 text-[13px] text-rose-700">
              {error}
            </div>
          )}
        </CardContent>
      </Card>

      <Card className="rounded-3xl shadow-sm">
        <CardContent className="p-6">
          <div className="mb-5 flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
            <div>
              <h2 className="text-base font-semibold text-slate-900">Schema Drift Validation & Mitigation</h2>
              <p className="mt-1 text-[13px] text-slate-500">
                New columns are treated as non-blocking additive drift. Missing, deleted, renamed, or structurally changed existing columns require intervention.
              </p>
            </div>
            <span className="rounded-full bg-slate-100 px-3 py-1 text-[11px] font-medium text-slate-700">
              Additive = Allow · Breaking = Block
            </span>
          </div>

          <div className="grid gap-4 lg:grid-cols-3">
            <div>
              <label className="mb-1 block text-[11px] font-medium text-slate-600">Metadata Version</label>
              <select
                value={validationVersionId}
                onChange={(event) => {
                  setValidationVersionId(event.target.value);
                  setValidationResult(null);
                }}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-[13px] outline-none"
              >
                <option value="">Select version</option>
                {versions.map((version) => (
                  <option key={version.metadata_version_id} value={version.metadata_version_id}>
                    {version.version_label} — {version.project_id} — {version.sandbox_schema}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-medium text-slate-600">Drift Simulation</label>
              <select
                value={driftMode}
                onChange={(event) => setDriftMode(event.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-[13px] outline-none"
              >
                <option value="no_drift">No Drift</option>
                <option value="additive">Additive Drift — New columns added</option>
                <option value="breaking">Breaking Drift — Missing/Renamed column</option>
              </select>
            </div>

            <div className="flex items-end gap-3">
              <Button onClick={validateDrift} disabled={validating} className="flex-1 rounded-xl">
                {validating ? 'Validating...' : 'Validate Drift'}
              </Button>
              <Button variant="outline" onClick={fetchMetadataWorkspace} className="rounded-xl">
                Refresh
              </Button>
            </div>
          </div>

          {validationResult && (
            <div className="mt-6 space-y-4">
              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
                  <div>
                    <p className="text-[13px] font-semibold text-slate-900">
                      {validationResult.version_label} · {validationResult.project_id} · {validationResult.sandbox_schema}
                    </p>
                    <p className="mt-1 text-[13px] text-slate-600">{validationResult.validation.summary}</p>
                  </div>
                  <span className={`w-fit rounded-full px-3 py-1 text-[11px] font-medium ${statusBadgeClass(validationResult.validation.overall_status)}`}>
                    {validationResult.validation.overall_status}
                  </span>
                </div>

                <div className="mt-4 grid gap-3 md:grid-cols-2">
                  <div className="rounded-xl bg-white p-4">
                    <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Decision</p>
                    <p className="mt-1 text-[13px] font-semibold text-slate-900">
                      {validationResult.validation.can_run ? 'Pipeline can continue' : 'Pipeline requires intervention'}
                    </p>
                  </div>
                  <div className="rounded-xl bg-white p-4">
                    <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Drift Type</p>
                    <p className="mt-1 text-[13px] font-semibold text-slate-900">{validationResult.validation.drift_type}</p>
                  </div>
                </div>

                <div className="mt-4 rounded-xl bg-white p-4">
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Mitigation Process</p>
                  <ul className="mt-2 list-disc space-y-1 pl-5 text-[13px] text-slate-600">
                    {(validationResult.validation.mitigation || []).map((item) => (
                      <li key={item}>{item}</li>
                    ))}
                  </ul>
                </div>

                {!validationResult.validation.can_run && (
                  <div className="mt-4">
                    <Button
                      onClick={createSuccessorVersion}
                      disabled={successorCreating}
                      className="rounded-xl bg-indigo-600 hover:bg-indigo-700"
                    >
                      {successorCreating ? 'Creating Successor...' : 'Create Successor Metadata Version'}
                    </Button>
                  </div>
                )}
              </div>

              <div className="overflow-hidden rounded-2xl border border-slate-200">
                <table className="w-full text-left text-[13px]">
                  <thead className="bg-slate-50 text-[11px] uppercase tracking-wide text-slate-500">
                    <tr>
                      <th className="px-4 py-3">Table</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3">New Columns</th>
                      <th className="px-4 py-3">Missing/Renamed</th>
                      <th className="px-4 py-3">Type Changes</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 bg-white">
                    {(validationResult.validation.tables || []).map((table) => (
                      <tr key={table.table_name}>
                        <td className="px-4 py-3 font-medium text-slate-900">{table.table_name}</td>
                        <td className="px-4 py-3">
                          <span className={`rounded-full px-2 py-1 text-[11px] font-medium ${statusBadgeClass(table.status)}`}>
                            {table.status}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-slate-600">{table.new_columns?.join(', ') || '—'}</td>
                        <td className="px-4 py-3 text-slate-600">{table.missing_columns?.join(', ') || '—'}</td>
                        <td className="px-4 py-3 text-slate-600">{table.type_changes?.length || '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      <Card className="rounded-3xl shadow-sm">
        <CardContent className="p-6">
          <div className="mb-5 flex items-start justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-slate-900">Saved Metadata Versions</h2>
              <p className="text-[13px] text-slate-500">
                Each row represents a project-specific metadata snapshot. New versions never overwrite previous versions.
              </p>
            </div>
            <span className="rounded-full bg-emerald-50 px-3 py-1 text-[11px] font-medium text-emerald-700">
              {activeVersions} Active
            </span>
          </div>

          <div className="overflow-hidden rounded-2xl border border-slate-200">
            <table className="w-full text-left text-[13px]">
              <thead className="bg-slate-50 text-[11px] uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-4 py-3">Version</th>
                  <th className="px-4 py-3">Project</th>
                  <th className="px-4 py-3">Sandbox Schema</th>
                  <th className="px-4 py-3">Target</th>
                  <th className="px-4 py-3">Tables</th>
                  <th className="px-4 py-3">Columns</th>
                  <th className="px-4 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {versions.length === 0 ? (
                  <tr>
                    <td colSpan="7" className="px-4 py-6 text-center text-slate-500">
                      No metadata versions created yet.
                    </td>
                  </tr>
                ) : (
                  versions.map((version) => (
                    <tr key={version.metadata_version_id}>
                      <td className="px-4 py-3 font-semibold text-slate-900">{version.version_label}</td>
                      <td className="px-4 py-3 text-slate-700">{version.project_id}</td>
                      <td className="px-4 py-3 text-slate-700">
                        <span className="block max-w-[260px] break-words font-medium">{version.sandbox_schema}</span>
                      </td>
                      <td className="px-4 py-3 text-slate-700">{version.target_environment}</td>
                      <td className="px-4 py-3 text-slate-700">{version.table_count}</td>
                      <td className="px-4 py-3 text-slate-700">{version.column_count}</td>
                      <td className="px-4 py-3">
                        <span className={`rounded-full px-2 py-1 text-[11px] font-medium ${version.status === 'ACTIVE' ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-600'}`}>
                          {version.status}
                        </span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
