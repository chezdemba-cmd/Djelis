"use client";

import { useSession } from "@/shared/session/SessionContext";
import SearchScreen from "@/modules/catalog/components/SearchScreen";
import { useRouter } from "next/navigation";
import { useEffect } from "react";

export default function SearchPage() {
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
      <SearchScreen />
    </div>
  );
}
