"use client";
import { useState } from "react";
import type { Company, User } from "@/lib/domain";
import { Label } from "./ui/label";
import { FieldSelect } from "./ui/field-select";
import styles from "./Login.module.css";

export function DemoLoginFields({
  users,
  companies,
  userId,
  onUserChange,
}: {
  users: User[];
  companies: Company[];
  userId: string;
  onUserChange: (id: string) => void;
}) {
  const [companyId, setCompanyId] = useState("");
  return (
    <>
      <div className={styles.sampleNotice}>
        Demo workspace · sample data. Changes reset when the local server
        restarts.
      </div>
      <div className="space-y-2">
        <Label htmlFor="company">Company</Label>
        <FieldSelect
          id="company"
          value={companyId}
          onValueChange={(selectedValue) => {
            setCompanyId(selectedValue);
            onUserChange("");
          }}
          required
          options={[
            { value: "", label: "Choose your company" },
            ...companies.map((c) => ({
              value: c.id,
              label: c.name,
            })),
          ]}
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor="user">User</Label>
        <FieldSelect
          id="user"
          value={userId}
          onValueChange={onUserChange}
          required
          disabled={!companyId}
          options={[
            { value: "", label: "Choose your name" },
            ...users
              .filter((u) => u.companyId === companyId)
              .map((u) => ({
                value: u.id,
                label: `${u.name} · ${u.role}`,
              })),
          ]}
        />
      </div>
    </>
  );
}
