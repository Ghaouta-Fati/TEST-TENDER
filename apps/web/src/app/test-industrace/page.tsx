"use client";

import { useState, useEffect } from "react";
import { ethers } from "ethers";

export default function IndustracePage() {
  // --- ÉTATS DE L'APPLICATION ---
  const [walletAddress, setWalletAddress] = useState<string>("");
  const [userProfile, setUserProfile] = useState<any>(null);
  const [jwt, setJwt] = useState<string | null>(null);
  const [logs, setLogs] = useState<string[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [view, setView] = useState<"LOGIN" | "ONBOARDING" | "DASHBOARD">("LOGIN");

  // Données Onboarding
  const [selectedRole, setSelectedRole] = useState("GOVERNMENT");
  const [displayName, setDisplayName] = useState("");
  const [email, setEmail] = useState("");

  const addLog = (msg: string) => {
    setLogs((prev) => [...prev, `[${new Date().toLocaleTimeString()}] ${msg}`]);
  };

  // --- LOGIQUE DE CONNEXION ET VÉRIFICATION (POKA-YOKE) ---
  const handleConnectAndVerify = async () => {
    setIsLoading(true);
    try {
      if (!(window as any).ethereum) throw new Error("MetaMask non détecté.");

      addLog("🟠 Connexion au Wallet...");
      const provider = new ethers.BrowserProvider((window as any).ethereum);
      const signer = await provider.getSigner();
      const address = await signer.getAddress();
      setWalletAddress(address);

      // 1. Récupération du Nonce (Défi) depuis le backend
      addLog("🟠 Récupération du défi de sécurité...");
      const nonceRes = await fetch(`http://localhost:3001/api/v1/auth/nonce?address=${address}`);
      const { nonce } = await nonceRes.json();

      // 2. Signature du message
      addLog("🟠 Signature du message dans MetaMask...");
      const signature = await signer.signMessage(nonce);

      // 3. Vérification du statut (Profil + NFT Hedera)
      addLog("🟠 Vérification du badge NFT et du profil...");
      const verifyRes = await fetch("http://localhost:3001/api/v1/auth/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ walletAddress: address, signature, nonce })
      });

      const data = await verifyRes.json();

      if (data.status === "LOGIN_SUCCESS") {
        setJwt(data.accessToken);
        setUserProfile(data.user);
        setView("DASHBOARD");
        addLog("✅ Accès autorisé : Badge NFT validé.");
      } else {
        addLog("⚠️ Aucun badge détecté. Passage à la création du profil...");
        setView("ONBOARDING");
      }
    } catch (error: any) {
      addLog(`❌ Erreur : ${error.message}`);
    } finally {
      setIsLoading(false);
    }
  };

  // --- LOGIQUE D'ONBOARDING ET MINT NFT ---
  const handleOnboarding = async () => {
    setIsLoading(true);
    addLog(`⏳ Déploiement du Smart Contract pour Minter le NFT ${selectedRole}...`);
    try {
      const response = await fetch("http://localhost:3001/api/v1/auth/onboard", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ 
          walletAddress, 
          role: selectedRole, 
          displayName, 
          email 
        })
      });

      const data = await response.json();
      if (response.ok) {
        setJwt(data.accessToken);
        setUserProfile(data.user);
        setView("DASHBOARD");
        addLog("✅ Profil créé et NFT gravé sur Hedera avec succès !");
      } else {
        throw new Error(data.message);
      }
    } catch (error: any) {
      addLog(`❌ Échec de l'onboarding : ${error.message}`);
    } finally {
      setIsLoading(false);
    }
  };

  // --- ACTION GOUVERNEMENTALE (TENDER OWNER) ---
  const handleCreateTender = async () => {
    addLog("🚀 Appel de la Factory de contrats pour l'appel d'offres...");
    // Logique d'appel vers TendersController ici
  };

  // --- RENDU UI ---
  return (
    <div style={containerStyle}>
      <header style={headerStyle}>
        <h1>🏭 Industrace-Web3</h1>
        <p>Traçabilité Industrielle & Lean Six Sigma sur Hedera</p>
      </header>

      <main style={mainStyle}>
        {/* VUE 1 : CONNEXION */}
        {view === "LOGIN" && (
          <div style={cardStyle}>
            <h2>Authentification Cryptographique</h2>
            <button onClick={handleConnectAndVerify} disabled={isLoading} style={btnStyle("#0052cc")}>
              {isLoading ? "Vérification..." : "🦊 Se connecter avec MetaMask"}
            </button>
          </div>
        )}

        {/* VUE 2 : ONBOARDING (MINT) */}
        {view === "ONBOARDING" && (
          <div style={cardStyle}>
            <h2>Création de votre Identité Numérique</h2>
            <p>Sélectionnez votre rôle pour Minter votre badge NFT officiel.</p>
            <div style={formGroup}>
              <label>Nom d'affichage :</label>
              <input type="text" value={displayName} onChange={(e) => setDisplayName(e.target.value)} style={inputStyle} />
              
              <label>Rôle Industriel :</label>
              <select value={selectedRole} onChange={(e) => setSelectedRole(e.target.value)} style={inputStyle}>
                <option value="GOVERNMENT">🏛️ Gouvernement (Tender Owner)</option>
                <option value="BIDDER">🏭 Entreprise (Soumissionnaire)</option>
                <option value="AUDITOR">🔍 Auditeur Qualité</option>
              </select>
            </div>
            <button onClick={handleOnboarding} style={btnStyle("#00875a")}>
              Minter mon NFT & Accéder
            </button>
          </div>
        )}

        {/* VUE 3 : DASHBOARD */}
        {view === "DASHBOARD" && userProfile && (
          <div style={cardStyle}>
            <h2>Tableau de Bord Sécurisé</h2>
            <div style={profileBox}>
              <p><strong>Wallet :</strong> {userProfile.walletAddress}</p>
              <p><strong>Rôle :</strong> {userProfile.role}</p>
              <p><strong>Status NFT :</strong> ✅ Vérifié sur Hedera</p>
            </div>

            {/* LE POKA-YOKE VISUEL : Bouton réservé au Gouvernement */}
            {userProfile.role === "GOVERNMENT" ? (
              <div style={actionBox}>
                <h3>Actions Administratives</h3>
                <button onClick={handleCreateTender} style={btnStyle("#d04437")}>
                  📄 Créer un Appel d'Offres (Smart Contract)
                </button>
              </div>
            ) : (
              <p style={{fontStyle: "italic", color: "#666"}}>En attente de publication d'offres par les autorités...</p>
            )}
          </div>
        )}
      </main>

      {/* TERMINAL DE TRAÇABILITÉ (VITAL POUR LA THÈSE) */}
      <footer style={terminalStyle}>
        <h4 style={{margin: "0 0 10px 0", color: "#fff"}}>📊 Terminal de Traçabilité Lean</h4>
        {logs.map((log, i) => <div key={i} style={{marginBottom: "5px"}}>{log}</div>)}
      </footer>
    </div>
  );
}

// --- STYLES (Lean Design) ---
const containerStyle = { maxWidth: "900px", margin: "0 auto", padding: "20px", fontFamily: "Segoe UI, sans-serif" };
const headerStyle = { textAlign: "center" as const, marginBottom: "40px", borderBottom: "2px solid #eee", paddingBottom: "20px" };
const mainStyle = { minHeight: "400px" };
const cardStyle = { backgroundColor: "#f9f9f9", padding: "30px", borderRadius: "10px", boxShadow: "0 4px 12px rgba(0,0,0,0.05)" };
const formGroup = { display: "flex", flexDirection: "column" as const, gap: "10px", margin: "20px 0" };
const inputStyle = { padding: "12px", borderRadius: "5px", border: "1px solid #ccc" };
const btnStyle = (bg: string) => ({ backgroundColor: bg, color: "white", padding: "14px", border: "none", borderRadius: "5px", cursor: "pointer", fontWeight: "bold" as const, width: "100%" });
const profileBox = { background: "#fff", padding: "15px", borderRadius: "5px", border: "1px solid #ddd", marginBottom: "20px" };
const actionBox = { borderTop: "2px solid #ddd", paddingTop: "20px", marginTop: "20px" };
const terminalStyle = { backgroundColor: "#1e1e1e", color: "#4af626", padding: "20px", borderRadius: "5px", marginTop: "40px", fontFamily: "monospace", fontSize: "13px", height: "150px", overflowY: "auto" as const };