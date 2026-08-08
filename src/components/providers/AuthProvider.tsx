"use client";

import React, { createContext, useContext, useState, ReactNode } from "react";

interface AuthContextType {
  masterKey: CryptoKey | null;
  rsaPrivateKey: CryptoKey | null;
  setKeys: (mk: CryptoKey, rsaPriv: CryptoKey) => void;
  clearKeys: () => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [masterKey, setMasterKey] = useState<CryptoKey | null>(null);
  const [rsaPrivateKey, setRsaPrivateKey] = useState<CryptoKey | null>(null);

  const setKeys = (mk: CryptoKey, rsaPriv: CryptoKey) => {
    setMasterKey(mk);
    setRsaPrivateKey(rsaPriv);
  };

  const clearKeys = () => {
    setMasterKey(null);
    setRsaPrivateKey(null);
  };

  return (
    <AuthContext.Provider value={{ masterKey, rsaPrivateKey, setKeys, clearKeys }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}
