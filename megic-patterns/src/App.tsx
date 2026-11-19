import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { MotionConfig } from 'framer-motion';
import { Toaster } from 'sonner';
import { PatientAppLayout } from './components/patient/PatientAppLayout';
import { PatientDataScope } from './components/shell/PatientDataScope';
import { ScrollToTop } from './components/shell/ScrollToTop';
import { AuthProvider } from './contexts/AuthContext';
import { DesignSystem } from './pages/DesignSystem';
import { PublicHome } from './pages/PublicHome';
import { OtpVerification } from './pages/auth/OtpVerification';
import { PatientIdIssued } from './pages/auth/PatientIdIssued';
import { PatientLogin } from './pages/auth/PatientLogin';
import { PatientRegister } from './pages/auth/PatientRegister';
import { RecoverPatientId } from './pages/auth/RecoverPatientId';
import { StaffChangePassword } from './pages/auth/StaffChangePassword';
import { StaffForgotPassword } from './pages/auth/StaffForgotPassword';
import { StaffLogin } from './pages/auth/StaffLogin';
import { SuperAdminLogin } from './pages/auth/SuperAdminLogin';
import { AppointmentDetails } from './pages/patient/AppointmentDetails';
import { BookAppointmentFlow } from './pages/patient/BookAppointmentFlow';
import { BookingConfirmation } from './pages/patient/BookingConfirmation';
import { ChatPage } from './pages/patient/ChatPage';
import { CompleteProfile } from './pages/patient/CompleteProfile';
import { DoctorProfile } from './pages/patient/DoctorProfile';
import { MyAppointments } from './pages/patient/MyAppointments';
import { NotificationsPage } from './pages/patient/NotificationsPage';
import { PatientDashboard } from './pages/patient/PatientDashboard';
import { ProfilePage } from './pages/patient/ProfilePage';
import { RescheduleAppointment } from './pages/patient/RescheduleAppointment';
import { SearchPage } from './pages/patient/SearchPage';
import { SupportPage } from './pages/patient/SupportPage';
import { DoctorLayout } from './components/doctor/DoctorLayout';
import { DoctorDataProvider } from './contexts/DoctorDataContext';
import { ConsultationForm } from './pages/doctor/ConsultationForm';
import { DoctorAccountPage } from './pages/doctor/DoctorAccountPage';
import { DoctorAppointmentDetails } from './pages/doctor/DoctorAppointmentDetails';
import { DoctorAppointments } from './pages/doctor/DoctorAppointments';
import { DoctorDashboard } from './pages/doctor/DoctorDashboard';
import { DoctorNotifications } from './pages/doctor/DoctorNotifications';
import { ManageAvailability } from './pages/doctor/ManageAvailability';

export function App() {
  return (
    <MotionConfig reducedMotion="user">
      <BrowserRouter>
        <AuthProvider>
          <PatientDataScope>
            <ScrollToTop />
            <Routes>
              <Route path="/" element={<PublicHome />} />
              <Route path="/book" element={<Navigate to="/app/book" replace />} />
              <Route path="/register" element={<PatientRegister />} />
              <Route path="/register/success" element={<PatientIdIssued />} />
              <Route path="/login" element={<PatientLogin />} />
              <Route path="/login/verify" element={<OtpVerification />} />
              <Route path="/recover" element={<RecoverPatientId />} />
              <Route path="/staff/login" element={<StaffLogin />} />
              <Route path="/staff/forgot-password" element={<StaffForgotPassword />} />
              <Route path="/staff/change-password" element={<StaffChangePassword />} />
              <Route path="/admin/login" element={<SuperAdminLogin />} />
              <Route path="/design-system" element={<DesignSystem />} />
              <Route path="/app" element={<PatientAppLayout />}>
                <Route index element={<PatientDashboard />} />
                <Route path="complete-profile" element={<CompleteProfile />} />
                <Route path="search" element={<SearchPage />} />
                <Route path="doctors/:id" element={<DoctorProfile />} />
                <Route path="book" element={<BookAppointmentFlow />} />
                <Route path="book/confirmed/:id" element={<BookingConfirmation />} />
                <Route path="appointments" element={<MyAppointments />} />
                <Route path="appointments/:id" element={<AppointmentDetails />} />
                <Route path="appointments/:id/reschedule" element={<RescheduleAppointment />} />
                <Route path="chat" element={<ChatPage />} />
                <Route path="chat/:id" element={<ChatPage />} />
                <Route path="support" element={<SupportPage />} />
                <Route path="notifications" element={<NotificationsPage />} />
                <Route path="profile" element={<ProfilePage />} />
              </Route>
              <Route
                path="/doctor"
                element={
                <DoctorDataProvider>
                    <DoctorLayout />
                  </DoctorDataProvider>
                }>
                
                <Route index element={<DoctorDashboard />} />
                <Route path="appointments" element={<DoctorAppointments />} />
                <Route path="appointments/:id" element={<DoctorAppointmentDetails />} />
                <Route path="appointments/:id/consultation" element={<ConsultationForm />} />
                <Route path="availability" element={<ManageAvailability />} />
                <Route path="notifications" element={<DoctorNotifications />} />
                <Route path="profile" element={<DoctorAccountPage />} />
              </Route>
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
            <Toaster position="top-right" toastOptions={{ unstyled: true }} />
          </PatientDataScope>
        </AuthProvider>
      </BrowserRouter>
    </MotionConfig>);

}