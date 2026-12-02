import React from "react";
import { useNavigate } from "react-router-dom";
import { LogOut } from "lucide-react";
import { useDashboardStyles, Button } from "./dashboard/DashboardKit";
import { wipeOfflineDeviceData } from "../utils/lmsOfflineWipe";

/* =========================================================================
   <LogoutButton /> — signs out on this device.

   Behaviour is unchanged and the order matters:
     1. wipeOfflineDeviceData()  (L10.2b step 4: offline packs + remembered licence leave this device)
     2. remove the token
     3. go to the start page
   Only the look changed: the solid red pill became the dashboard's secondary
   button with a log-out icon (signing out is not a destructive action).

   Optional props: variant ("secondary" | "ghost" | "danger"), size ("sm"), label.
========================================================================= */

export default function LogoutButton({ variant = "secondary", size, label = "Log out" }) {
  useDashboardStyles();
  const navigate = useNavigate();

  const logout = () => {
    wipeOfflineDeviceData(); // L10.2b step 4: offline packs + remembered licence leave this device
    localStorage.removeItem("token");
    navigate("/");
  };

  return (
    <Button variant={variant} size={size} Icon={LogOut} onClick={logout}>
      {label}
    </Button>
  );
}
