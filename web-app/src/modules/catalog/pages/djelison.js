"use client";

import { useSession } from "@/shared/session/SessionContext";
import DjelisonScreen from "../components/DjelisonScreen";
import LibraryPage from "../components/MediaLibrary";

// children : présentation publique, rendue par le serveur pour les visiteurs.
export default function DjelisonPage({ children }) {
  const { isAuthenticated } = useSession();
  return isAuthenticated ? <LibraryPage screen={DjelisonScreen} /> : children;
}
