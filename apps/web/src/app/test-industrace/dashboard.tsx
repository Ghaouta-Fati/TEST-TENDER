"use client";

import { useEffect, useState } from "react";

export default function DashboardPage() {
  const [role, setRole] = useState<string | null>(null);

  useEffect(() => {
    // On récupère le rôle depuis le stockage local (enregistré lors de la connexion)
    setRole(localStorage.getItem("industrace_role"));
  }, []);

  return (
    <div style={{ padding: "40px", fontFamily: "sans-serif" }}>
      <h1>Espace de Travail Sécurisé</h1>
      <p>Bienvenue dans le tableau de bord Industrace.</p>
      <p>Votre rôle actif est : <strong style={{ color: "#0052cc" }}>{role || "Chargement..."}</strong></p>

      {role === "GOVERNMENT" && (
        <div style={{ padding: "20px", backgroundColor: "#e3fcef", border: "1px solid #00875a", borderRadius: "5px", marginTop: "20px" }}>
          <h2 style={{ color: "#00875a", marginTop: 0 }}>⚙️ Gestion des Appels d'Offres</h2>
          <button style={{ padding: "10px 20px", backgroundColor: "#00875a", color: "white", border: "none", borderRadius: "4px", cursor: "pointer" }}>
            + Créer un Appel d'Offres
          </button>
        </div>
      )}

      {role === "BIDDER" && (
        <div style={{ padding: "20px", backgroundColor: "#f4f5f7", border: "1px solid #ccc", borderRadius: "5px", marginTop: "20px" }}>
          <h2>📋 Appels d'offres disponibles</h2>
          <p>Consultez les offres publiées par le gouvernement et soumettez vos documents.</p>
        </div>
      )}
    </div>
  );
}