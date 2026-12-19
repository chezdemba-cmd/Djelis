"use client";

import { useSession } from "@/shared/session/SessionContext";
import MyListScreen from "@/modules/catalog/components/MyListScreen";
import { useRouter } from "next/navigation";
import { useEffect } from "react";

export default function MyListPage() {
  const { isAuthenticated, currentProfile } = useSession();
  const router = useRouter();

  useEffect(() => {
    if (!isAuthenticated || !currentProfile) {
      router.push('/browse');
    }
  }, [isAuthenticated, currentProfile, router]);

  if (!isAuthenticated || !currentProfile) return null;

  return (
    <div className="app-page active">
      <MyListScreen isAuthenticated={isAuthenticated} openAuthModal={() => {}} />
    </div>
  );
}
