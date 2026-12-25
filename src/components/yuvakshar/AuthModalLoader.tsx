"use client";

import dynamic from "next/dynamic";

const AuthModal = dynamic(() => import("@/components/yuvakshar/AuthModal"), {
  ssr: false,
});

export default function AuthModalLoader() {
  return <AuthModal />;
}
