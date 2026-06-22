import { useState } from 'react';
import { Plug } from 'lucide-react';
import { Card, CardContent } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { PageHeader } from '../components/ui/PageHeader';
import { blueprintConnections } from '../lib/constants';

export default function SourceConnectionsPage() {
  const [connections, setConnections] = useState(blueprintConnections);
  const [connectionName, setConnectionName] = useState('SQL_NEW_SOURCE');
  const [connectionType, setConnectionType] = useState('SQL Server');
  const [connectionStatus, setConnectionStatus] = useState('');

  const addConnection = () => {
    const newConnection = {
      name: connectionName || 'SQL_NEW_SOURCE',
      type: connectionType,
      sourceType: connectionType === 'SFTP' ? 'File' : 'DB',
      connection: connectionType === 'SFTP' ? 'sftp://feeds.company.com/inbound' : 'server.company.com:1433/DDB',
      status: 'Draft',
      purpose: 'New connection created from UI simulation',
    };
    setConnections((current) => [newConnection, ...current]);
    setConnectionStatus(`Connection ${newConnection.name} added as Draft.`);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Source Connections"
        description="Enterprise-style connection catalog for source and target systems used by TDM pipelines."
        icon={Plug}
      />

      <Card className="rounded-2xl shadow-sm">
        <CardContent className="p-6">
          <div className="mb-5 flex items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-slate-900">Create Connection</h2>
              <p className="text-[13px] text-slate-500">Simulates connection onboarding before metadata import.</p>
            </div>
            <span className="rounded-full bg-purple-50 px-3 py-1 text-[11px] font-medium text-purple-700">Connection Manager</span>
          </div>

          <div className="grid gap-4 md:grid-cols-[1fr_220px_auto] md:items-end">
            <div>
              <label className="mb-1 block text-[11px] font-medium text-slate-600">Connection Name</label>
              <input
                value={connectionName}
                onChange={(e) => setConnectionName(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-[13px] outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-medium text-slate-600">Database / Source Type</label>
              <select
                value={connectionType}
                onChange={(e) => setConnectionType(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-[13px] outline-none"
              >
                <option>SQL Server</option>
                <option>Databricks</option>
                <option>Oracle</option>
                <option>SFTP</option>
                <option>Salesforce</option>
              </select>
            </div>
            <Button onClick={addConnection} className="rounded-xl">Add Connection</Button>
          </div>

          {connectionStatus && (
            <div className="mt-4 rounded-xl border border-emerald-100 bg-emerald-50 px-4 py-3 text-[13px] text-emerald-700">
              {connectionStatus}
            </div>
          )}
        </CardContent>
      </Card>

      <Card className="rounded-2xl shadow-sm">
        <CardContent className="p-6">
          <h2 className="text-base font-semibold text-slate-900">Connection Catalog</h2>
          <div className="mt-5 overflow-x-auto rounded-2xl border border-slate-200">
            <table className="w-full min-w-[900px] text-left text-[13px]">
              <thead className="bg-slate-50 text-[11px] uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3">Connection</th>
                  <th className="px-4 py-3">Type</th>
                  <th className="px-4 py-3">Source Type</th>
                  <th className="px-4 py-3">Connection String</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {connections.map((connection) => (
                  <tr key={connection.name}>
                    <td className="px-4 py-3 font-semibold text-slate-900">{connection.name}</td>
                    <td className="px-4 py-3 text-slate-600">{connection.type}</td>
                    <td className="px-4 py-3 text-slate-600">{connection.sourceType}</td>
                    <td className="px-4 py-3 text-slate-600">{connection.connection}</td>
                    <td className="px-4 py-3">
                      <span className={`rounded-full px-3 py-1 text-[11px] font-medium ${connection.status === 'Connected' ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'}`}>
                        {connection.status}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <Button variant="outline" className="rounded-xl" onClick={() => setConnectionStatus(`Connection test successful for ${connection.name}.`)}>
                        Test
                      </Button>
                    </td>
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
