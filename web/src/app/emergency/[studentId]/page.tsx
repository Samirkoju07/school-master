'use client';

import { useState, useEffect, useRef } from 'react';
import { useParams } from 'next/navigation';
import { api } from '@/lib/api';
import { MapPin, PhoneCall, ShieldAlert, Loader2, Navigation, MessageCircle } from 'lucide-react';

export default function EmergencyPortalPage() {
  const { studentId } = useParams();
  
  const [data, setData] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [trackingActive, setTrackingActive] = useState(false);
  const [locationPermission, setLocationPermission] = useState<string>('prompt');
  
  const watchIdRef = useRef<number | null>(null);
  
  useEffect(() => {
    // 1. Fetch student emergency info and create alert session
    const startEmergencySession = async () => {
      try {
        const res = await api.post(`/safety/scan/${studentId}`);
        setData(res.data);
      } catch (err: any) {
        console.error(err);
        setError('Unable to load emergency information or invalid ID.');
      } finally {
        setIsLoading(false);
      }
    };
    
    startEmergencySession();
    
    // Cleanup GPS tracking on unmount
    return () => {
      if (watchIdRef.current !== null) {
        navigator.geolocation.clearWatch(watchIdRef.current);
      }
    };
  }, [studentId]);

  const requestLocationTracking = () => {
    if (!navigator.geolocation) {
      alert('Geolocation is not supported by your browser.');
      return;
    }

    watchIdRef.current = navigator.geolocation.watchPosition(
      async (position) => {
        setLocationPermission('granted');
        setTrackingActive(true);
        
        // Send ping to server
        if (data?.alert_id) {
          try {
            await api.post(`/safety/ping/${data.alert_id}`, {
              latitude: position.coords.latitude,
              longitude: position.coords.longitude,
              accuracy: position.coords.accuracy,
            });
          } catch (err) {
            console.error('Failed to send location ping', err);
          }
        }
      },
      (error) => {
        console.error('Location error', error);
        setLocationPermission('denied');
        setTrackingActive(false);
        alert('Location Access Denied. Please enable location services so the school can find the child.');
      },
      {
        enableHighAccuracy: true,
        maximumAge: 0,
        timeout: 10000,
      }
    );
  };

  if (isLoading) {
    return (
      <div className="flex justify-center items-center h-screen bg-red-50">
        <div className="flex flex-col items-center">
          <Loader2 className="animate-spin h-10 w-10 text-red-600 mb-4" />
          <p className="text-red-800 font-medium animate-pulse">Initializing Emergency Protocol...</p>
        </div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="flex flex-col items-center justify-center h-screen bg-gray-50 p-6 text-center">
        <ShieldAlert className="h-16 w-16 text-gray-400 mb-4" />
        <h2 className="text-2xl font-bold text-gray-800 mb-2">Invalid Code</h2>
        <p className="text-gray-600">{error || 'This QR code is invalid or has expired.'}</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 pb-12">
      {/* Header */}
      <div className="bg-red-600 text-white p-6 shadow-md text-center rounded-b-3xl">
        <ShieldAlert className="h-12 w-12 mx-auto mb-3 text-red-100" />
        <h1 className="text-2xl font-bold uppercase tracking-wide">Emergency Assistance</h1>
        <p className="text-red-100 mt-2 text-sm max-w-sm mx-auto">
          You have scanned the ID of a potentially lost student. Please assist us in safely returning them.
        </p>
      </div>

      <div className="max-w-md mx-auto px-4 mt-[-20px] relative z-10">
        
        {/* Student Info Card */}
        <div className="bg-white rounded-2xl shadow-xl overflow-hidden mb-6">
          <div className="p-6 flex flex-col items-center">
            <div className="w-24 h-24 rounded-full overflow-hidden border-4 border-red-100 shadow-inner mb-4">
              {data.student_photo ? (
                <img src={data.student_photo} alt="Student" className="w-full h-full object-cover" />
              ) : (
                <div className="w-full h-full bg-gray-100 flex items-center justify-center text-gray-400 text-3xl">
                  {data.student_name.charAt(0)}
                </div>
              )}
            </div>
            <h2 className="text-xl font-bold text-gray-900">{data.student_name}</h2>
            <div className="text-sm font-medium text-red-600 uppercase tracking-widest mt-1">Student</div>
            
            <div className="w-full mt-6 bg-gray-50 rounded-xl p-4 border border-gray-100">
              <div className="text-xs text-gray-500 uppercase font-semibold mb-1">School</div>
              <div className="text-gray-900 font-medium mb-3">{data.school_name}</div>
              
              <div className="text-xs text-gray-500 uppercase font-semibold mb-1">Parent/Guardian</div>
              <div className="text-gray-900 font-medium">{data.parent_name}</div>
            </div>
          </div>
        </div>

        {/* Location Tracking Card */}
        <div className={`bg-white rounded-2xl shadow-xl p-6 mb-6 border-2 transition-colors duration-500 ${trackingActive ? 'border-green-500 bg-green-50/30' : 'border-red-500 bg-red-50/30'}`}>
          <div className="flex items-start gap-4">
            <div className={`p-3 rounded-full ${trackingActive ? 'bg-green-100 text-green-600' : 'bg-red-100 text-red-600'}`}>
              <Navigation className={`h-6 w-6 ${trackingActive ? 'animate-pulse' : ''}`} />
            </div>
            <div className="flex-1">
              <h3 className={`font-bold ${trackingActive ? 'text-green-700' : 'text-red-700'}`}>
                {trackingActive ? 'Live Tracking Active' : 'Location Required'}
              </h3>
              <p className="text-sm text-gray-600 mt-1">
                {trackingActive 
                  ? 'Your location is securely being sent to the school to help them find the student. Thank you.'
                  : 'We need your live location so the school staff can quickly dispatch help to this exact spot.'}
              </p>
              
              {!trackingActive && (
                <button 
                  onClick={requestLocationTracking}
                  className="mt-4 w-full py-2.5 bg-red-600 hover:bg-red-700 text-white rounded-xl font-medium shadow-sm transition-colors text-sm"
                >
                  Allow Location Access
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="space-y-3">
          <a 
            href={`tel:${data.school_phone}`}
            className="flex items-center justify-center gap-3 w-full p-4 bg-white border border-gray-200 rounded-2xl shadow-sm text-gray-900 font-semibold hover:bg-gray-50 transition-colors"
          >
            <div className="p-2 bg-indigo-100 text-indigo-600 rounded-full">
              <PhoneCall className="h-5 w-5" />
            </div>
            Call School
          </a>
          
          <a 
            href={`tel:${data.parent_phone}`}
            className="flex items-center justify-center gap-3 w-full p-4 bg-white border border-gray-200 rounded-2xl shadow-sm text-gray-900 font-semibold hover:bg-gray-50 transition-colors"
          >
            <div className="p-2 bg-blue-100 text-blue-600 rounded-full">
              <PhoneCall className="h-5 w-5" />
            </div>
            Call Parent
          </a>
        </div>
        
        <div className="mt-8 text-center text-xs text-gray-400">
          EduOS Smart Safety System &copy; {new Date().getFullYear()}
        </div>

      </div>
    </div>
  );
}
