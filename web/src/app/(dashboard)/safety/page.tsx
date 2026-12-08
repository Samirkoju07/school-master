'use client';

import { useState, useEffect } from 'react';
import { api } from '@/lib/api';
import { ShieldAlert, MapPin, CheckCircle, Clock, Smartphone, User, RefreshCw, Loader2, Info } from 'lucide-react';
import dayjs from 'dayjs';
import relativeTime from 'dayjs/plugin/relativeTime';
dayjs.extend(relativeTime);

export default function SafetyDashboardPage() {
  const [alerts, setAlerts] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [selectedAlert, setSelectedAlert] = useState<any>(null);
  const [pings, setPings] = useState<any[]>([]);
  const [isResolving, setIsResolving] = useState(false);

  const fetchAlerts = async () => {
    try {
      const res = await api.get('/safety/alerts');
      setAlerts(res.data);
      setIsLoading(false);
    } catch (err) {
      console.error(err);
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchAlerts();
    const interval = setInterval(fetchAlerts, 10000); // Poll every 10s
    return () => clearInterval(interval);
  }, []);

  const loadAlertDetails = async (alert: any) => {
    setSelectedAlert(alert);
    try {
      const res = await api.get(`/safety/alerts/${alert.id}/pings`);
      setPings(res.data);
    } catch (err) {
      console.error(err);
    }
  };

  const resolveAlert = async (id: string) => {
    if (!confirm('Are you sure you want to resolve this emergency alert?')) return;
    setIsResolving(true);
    try {
      await api.patch(`/safety/alerts/${id}/resolve`, { notes: 'Resolved from dashboard' });
      await fetchAlerts();
      setSelectedAlert(null);
    } catch (err) {
      console.error(err);
    } finally {
      setIsResolving(false);
    }
  };

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      <div className="flex justify-between items-end">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white flex items-center">
            <ShieldAlert className="h-7 w-7 text-red-600 mr-2" />
            Safety & Emergency Center
          </h1>
          <p className="text-gray-500 dark:text-gray-400 mt-1">
            Monitor real-time SOS alerts scanned from student ID cards.
          </p>
        </div>
        <button 
          onClick={fetchAlerts}
          className="flex items-center px-4 py-2 bg-white dark:bg-gray-800 border border-gray-300 dark:border-gray-700 rounded-xl text-sm font-medium hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors"
        >
          <RefreshCw className="h-4 w-4 mr-2" /> Refresh
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* Alerts List */}
        <div className="lg:col-span-1 space-y-4">
          <h2 className="font-semibold text-gray-900 dark:text-white text-lg">Recent Alerts</h2>
          
          {isLoading ? (
            <div className="flex justify-center p-8"><Loader2 className="animate-spin h-6 w-6 text-red-500" /></div>
          ) : alerts.length === 0 ? (
            <div className="bg-white dark:bg-gray-800 p-8 rounded-2xl text-center border border-gray-200 dark:border-gray-700">
              <ShieldAlert className="h-10 w-10 text-gray-300 dark:text-gray-600 mx-auto mb-3" />
              <h3 className="text-gray-900 dark:text-white font-medium">No Alerts</h3>
              <p className="text-gray-500 text-sm mt-1">There are no active emergency alerts.</p>
            </div>
          ) : (
            <div className="space-y-3 max-h-[700px] overflow-y-auto pr-2">
              {alerts.map((alert) => (
                <div 
                  key={alert.id}
                  onClick={() => loadAlertDetails(alert)}
                  className={`p-4 rounded-2xl border cursor-pointer transition-all ${
                    selectedAlert?.id === alert.id 
                      ? 'border-red-500 bg-red-50 dark:bg-red-900/20 shadow-md ring-1 ring-red-500' 
                      : 'border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 hover:border-red-300'
                  }`}
                >
                  <div className="flex justify-between items-start mb-2">
                    <div className="flex items-center">
                      <div className={`w-2 h-2 rounded-full mr-2 ${alert.status === 'active' ? 'bg-red-500 animate-pulse' : 'bg-green-500'}`} />
                      <span className={`text-xs font-bold uppercase tracking-wider ${alert.status === 'active' ? 'text-red-600' : 'text-green-600'}`}>
                        {alert.status}
                      </span>
                    </div>
                    <span className="text-xs text-gray-500 flex items-center">
                      <Clock className="h-3 w-3 mr-1" /> {dayjs(alert.created_at).fromNow()}
                    </span>
                  </div>
                  
                  <h3 className="font-bold text-gray-900 dark:text-white text-lg">{alert.student_name}</h3>
                  <div className="text-sm text-gray-600 dark:text-gray-400 font-mono mt-1">ID: {alert.admission_number}</div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Details & Live Tracking View */}
        <div className="lg:col-span-2">
          {selectedAlert ? (
            <div className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-2xl shadow-sm overflow-hidden h-full flex flex-col">
              
              {/* Alert Header */}
              <div className="p-6 border-b border-gray-200 dark:border-gray-700 flex justify-between items-start">
                <div>
                  <h2 className="text-2xl font-bold text-gray-900 dark:text-white flex items-center">
                    {selectedAlert.student_name}
                    {selectedAlert.status === 'active' && <span className="ml-3 px-2.5 py-0.5 rounded-full bg-red-100 text-red-700 text-xs font-bold uppercase">Emergency Active</span>}
                    {selectedAlert.status === 'resolved' && <span className="ml-3 px-2.5 py-0.5 rounded-full bg-green-100 text-green-700 text-xs font-bold uppercase">Resolved</span>}
                  </h2>
                  <div className="mt-2 flex gap-4 text-sm text-gray-600 dark:text-gray-400">
                    <span className="flex items-center"><User className="h-4 w-4 mr-1"/> ID: {selectedAlert.admission_number}</span>
                    <span className="flex items-center"><Smartphone className="h-4 w-4 mr-1"/> Scanned: {dayjs(selectedAlert.created_at).format('MMM D, h:mm A')}</span>
                  </div>
                </div>
                
                {selectedAlert.status === 'active' && (
                  <button
                    onClick={() => resolveAlert(selectedAlert.id)}
                    disabled={isResolving}
                    className="flex items-center px-4 py-2 bg-green-600 hover:bg-green-700 text-white rounded-xl text-sm font-medium transition-colors"
                  >
                    {isResolving ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <CheckCircle className="h-4 w-4 mr-2" />}
                    Mark Resolved
                  </button>
                )}
              </div>

              {/* Ping Data (Mock Map) */}
              <div className="flex-1 p-6 bg-gray-50 dark:bg-gray-900/50">
                <h3 className="font-semibold text-gray-900 dark:text-white mb-4 flex items-center">
                  <MapPin className="h-5 w-5 text-indigo-500 mr-2" /> Live Location Tracking
                </h3>
                
                {pings.length === 0 ? (
                  <div className="bg-white dark:bg-gray-800 p-8 rounded-xl border border-gray-200 dark:border-gray-700 text-center">
                    <Info className="h-8 w-8 text-indigo-400 mx-auto mb-3" />
                    <p className="text-gray-900 dark:text-white font-medium">Waiting for location data...</p>
                    <p className="text-gray-500 text-sm mt-1">The person who scanned the ID card must allow location permissions in their browser.</p>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {/* Simulated Map View - Just shows the latest ping prominently */}
                    <div className="bg-indigo-50 dark:bg-indigo-900/20 border border-indigo-200 dark:border-indigo-800 p-6 rounded-2xl flex items-center justify-between">
                      <div>
                        <div className="text-xs font-bold text-indigo-600 uppercase tracking-widest mb-1">Latest Coordinates</div>
                        <div className="text-2xl font-mono text-gray-900 dark:text-white">
                          {pings[0].latitude.toFixed(6)}, {pings[0].longitude.toFixed(6)}
                        </div>
                        <div className="text-sm text-gray-500 mt-1">Accuracy: ~{pings[0].accuracy ? Math.round(pings[0].accuracy) : '?'} meters</div>
                      </div>
                      <a 
                        href={`https://www.google.com/maps/search/?api=1&query=${pings[0].latitude},${pings[0].longitude}`}
                        target="_blank"
                        rel="noreferrer"
                        className="px-4 py-2 bg-indigo-600 text-white rounded-xl shadow hover:bg-indigo-700 text-sm font-medium"
                      >
                        Open in Google Maps
                      </a>
                    </div>
                    
                    {/* Breadcrumbs */}
                    <div>
                      <h4 className="text-sm font-medium text-gray-500 uppercase tracking-wider mb-3">Location History</h4>
                      <div className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl overflow-hidden">
                        <table className="min-w-full divide-y divide-gray-200 dark:divide-gray-700">
                          <thead className="bg-gray-50 dark:bg-gray-900">
                            <tr>
                              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Time</th>
                              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Coordinates</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-gray-200 dark:divide-gray-700">
                            {pings.map(ping => (
                              <tr key={ping.id}>
                                <td className="px-6 py-3 text-sm text-gray-900 dark:text-gray-300 font-medium">
                                  {dayjs(ping.timestamp).format('h:mm:ss A')}
                                </td>
                                <td className="px-6 py-3 text-sm text-gray-500 font-mono">
                                  {ping.latitude.toFixed(6)}, {ping.longitude.toFixed(6)}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-2xl h-full flex flex-col items-center justify-center p-12 text-center text-gray-500">
              <ShieldAlert className="h-16 w-16 text-gray-300 dark:text-gray-600 mb-4" />
              <h3 className="text-lg font-medium text-gray-900 dark:text-white">Select an Alert</h3>
              <p>Click on an emergency alert from the list to view live tracking data and details.</p>
            </div>
          )}
        </div>

      </div>
    </div>
  );
}
