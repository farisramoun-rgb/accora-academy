"use client";

import { useState, useEffect } from "react";

export function useSidebar() {
  const [isOpen, setIsOpen] = useState(true);
  const [isCollapsed, setIsCollapsed] = useState(false);

  useEffect(() => {
    const saved = localStorage.getItem("sidebar-state");
    if (saved) {
      const state = JSON.parse(saved);
      setIsOpen(state.isOpen ?? true);
      setIsCollapsed(state.isCollapsed ?? false);
    }
  }, []);

  useEffect(() => {
    localStorage.setItem(
      "sidebar-state",
      JSON.stringify({ isOpen, isCollapsed })
    );
  }, [isOpen, isCollapsed]);

  const toggle = () => setIsOpen(!isOpen);
  const collapse = () => setIsCollapsed(!isCollapsed);
  const open = () => setIsOpen(true);
  const close = () => setIsOpen(false);

  return {
    isOpen,
    isCollapsed,
    toggle,
    collapse,
    open,
    close,
  };
}
