import { useEffect, useState } from 'react';
import axios from 'axios';
import { Tags } from 'lucide-react';
import { Card, CardContent } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { PageHeader } from '../components/ui/PageHeader';
import { API_BASE_URL } from '../lib/constants';

export default function DataClassificationPage() {
  const [datasets, setDatasets] = useState([]);
  const [selectedDatasetId, setSelectedDatasetId] = useState('');
  const [selectedDataset, setSelectedDataset] = useState(null);
  const [loading, setLoading] = useState(false);

  const fetchDatasets = async () => {
    try {
      setLoading(true);
      const response = await axios.get(`${API_BASE_URL}/datasets`);
      const datasetList = response.data.datasets || [];
      setDatasets(datasetList);
      if (datasetList.length > 0 && !selectedDatasetId) {
        setSelectedDatasetId(datasetList[0].dataset_id);
        setSelectedDataset(datasetList[0]);
      }
      setLoading(false);
    } catch (err) {
      console.error(err);
      setLoading(false);
    }
  };

  useEffect(() => { fetchDatasets(); }, []);

  const handleDatasetChange = (datasetId) => {
    setSelectedDatasetId(datasetId);
    const dataset = datasets.find((item) => item.dataset_id === datasetId);
    setSelectedDataset(dataset || null);
  };

  const getClassification = (column) => {
    const name = column.name.toLowerCase();
    if (name.includes('ssn') || name.includes('social_security')) return 'Highly Sensitive Identifier';
    if (name.includes('name') || name.includes('email') || name.includes('phone') || name.includes('address')) return 'Personal Identifiable Information';
    if (name.includes('dob') || name.includes('birth') || name.includes('date_of_birth')) return 'Sensitive Personal Attribute';
    if (name.endsWith('_id') || name === 'id') return 'Business Identifier';
    if (name.includes('balance') || name.includes('salary') || name.includes('amount')) return 'Financial Attribute';
    return 'Non-Sensitive Attribute';
  };

  const getTag = (column) => {
    const classification = getClassification(column);
    if (classification === 'Highly Sensitive Identifier') return 'CONFIDENTIAL';
    if (classification === 'Personal Identifiable Information') return 'PII';
    if (classification === 'Sensitive Personal Attribute') return 'SENSITIVE';
    if (classification === 'Financial Attribute') return 'FINANCIAL';
    if (classification === 'Business Identifier') return 'IDENTIFIER';
    return 'PUBLIC';
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Data Classification"
        description="Review AI-assisted classification, masking rule suggestions, override eligibility, and assigned data tags."
        icon={Tags}
      />

      <Card className="rounded-2xl shadow-sm">
        <CardContent className="p-6">
          <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
            <div>
              <h2 className="text-base font-semibold text-slate-900">Classification Workspace</h2>
              <p className="text-[13px] text-slate-500">Select a dataset to review column-level classification and masking recommendations.</p>
            </div>
            <Button variant="outline" className="rounded-xl" onClick={fetchDatasets}>Refresh Datasets</Button>
          </div>

          <div className="mt-6 grid gap-4 md:grid-cols-3">
            <div className="md:col-span-2">
              <label className="text-[13px] font-medium text-slate-700">Dataset / Table</label>
              <select
                value={selectedDatasetId}
                onChange={(event) => handleDatasetChange(event.target.value)}
                className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-[13px] outline-none"
              >
                <option value="">{loading ? 'Loading datasets...' : 'Select dataset'}</option>
                {datasets.map((dataset) => (
                  <option key={dataset.dataset_id} value={dataset.dataset_id}>{dataset.filename}</option>
                ))}
              </select>
            </div>
            <div className="rounded-2xl bg-slate-50 p-4">
              <p className="text-[13px] font-medium text-slate-900">Source Type</p>
              <p className="mt-2 text-[13px] text-slate-600">{selectedDataset?.source_type || 'No dataset selected'}</p>
            </div>
          </div>
        </CardContent>
      </Card>

      {!selectedDataset && (
        <Card className="rounded-2xl shadow-sm">
          <CardContent className="p-6">
            <p className="text-[13px] text-slate-600">No dataset available yet. Go to Execute → Pipeline Workspace and upload or generate data first.</p>
          </CardContent>
        </Card>
      )}

      {selectedDataset && (
        <Card className="rounded-2xl shadow-sm">
          <CardContent className="p-6">
            <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
              <div>
                <h2 className="text-base font-semibold text-slate-900">AI-Assisted Classification Results</h2>
                <p className="text-[13px] text-slate-500">Dataset: {selectedDataset.filename}</p>
              </div>
              <div className="rounded-full bg-slate-100 px-4 py-2 text-[11px] font-medium text-slate-600">
                {selectedDataset.columns?.length || 0} columns detected
              </div>
            </div>

            <div className="mt-6 overflow-x-auto rounded-2xl border border-slate-200">
              <table className="w-full min-w-[1100px] text-left text-[13px]">
                <thead className="bg-slate-50 text-slate-600">
                  <tr>
                    <th className="px-4 py-3 font-medium">Table Name</th>
                    <th className="px-4 py-3 font-medium">Column Name</th>
                    <th className="px-4 py-3 font-medium">Detected Type</th>
                    <th className="px-4 py-3 font-medium">AI Assigned Classification</th>
                    <th className="px-4 py-3 font-medium">AI Assisted Masking Rule</th>
                    <th className="px-4 py-3 font-medium">Override</th>
                    <th className="px-4 py-3 font-medium">Assigned Tag</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {(selectedDataset.columns || []).map((column) => (
                    <tr key={column.name} className="bg-white">
                      <td className="px-4 py-3 text-slate-700">{selectedDataset.filename}</td>
                      <td className="px-4 py-3 font-medium text-slate-900">{column.name}</td>
                      <td className="px-4 py-3 text-slate-600">{column.type || 'unknown'}</td>
                      <td className="px-4 py-3">
                        <span className={`inline-flex rounded-full px-3 py-1 text-[11px] font-medium ${column.pii ? 'bg-amber-50 text-amber-700' : 'bg-slate-100 text-slate-600'}`}>
                          {getClassification(column)}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-slate-700">{column.rule || 'No Masking'}</td>
                      <td className="px-4 py-3">
                        <span className="rounded-full bg-emerald-50 px-3 py-1 text-[11px] font-medium text-emerald-700">Yes</span>
                      </td>
                      <td className="px-4 py-3">
                        <span className="rounded-full bg-slate-900 px-3 py-1 text-[11px] font-medium text-white">{getTag(column)}</span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="mt-5 rounded-2xl bg-slate-50 p-4 text-[13px] text-slate-600">
              <p className="font-medium text-slate-900">MVP Note</p>
              <p className="mt-1">This currently uses rule-based classification from column names. Later, this can be upgraded to GenAI/Presidio-based classification using column names, data samples, descriptions, and business metadata.</p>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
