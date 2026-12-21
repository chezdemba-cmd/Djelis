"use client";

import { useSession } from "@/shared/session/SessionContext";
import ProfileScreen from "@/modules/account/components/ProfileScreen";
import { useRouter } from "next/navigation";
import { useEffect } from "react";

export default function ProfilePage() {
  const { isAuthenticated, currentProfile, isAdmin, logout, selectProfile } = useSession();
  const router = useRouter();

  useEffect(() => {
    if (!isAuthenticated || !currentProfile) {
      router.push('/browse');
    }
  }, [isAuthenticated, currentProfile, router]);

  if (!isAuthenticated || !currentProfile) return null;

  return (
    <div className="app-page active">
      <ProfileScreen
        isAuthenticated={isAuthenticated}
        isAdmin={isAdmin}
        currentProfile={currentProfile}
        onLogout={logout}
        onChangeProfile={() => selectProfile(null)}
        openAuthModal={() => {}}
        onOpenAdmin={() => router.push('/admin')}
      />
    </div>
  );
}
