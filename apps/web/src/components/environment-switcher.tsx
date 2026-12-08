import { ShieldCheck } from "lucide-react";

import type { EnvironmentSwitcherProps } from "./environment.types.js";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "./ui/select.js";
import { Tabs, TabsList, TabsTrigger } from "./ui/tabs.js";

const maxTabs = 5;

export function EnvironmentSwitcher({
  environments,
  selectedId,
  onSelect,
}: EnvironmentSwitcherProps) {
  if (environments.length > maxTabs) {
    return (
      <Select onValueChange={onSelect} value={selectedId}>
        <SelectTrigger aria-label="Environment" className="min-w-44">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {environments.map((environment) => (
            <SelectItem key={environment.id} value={environment.id}>
              {environment.name}
              {environment.isProtected ? " (protected)" : ""}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    );
  }

  return (
    <Tabs onValueChange={onSelect} value={selectedId}>
      <TabsList aria-label="Environment">
        {environments.map((environment) => (
          <TabsTrigger key={environment.id} value={environment.id}>
            {environment.isProtected && (
              <ShieldCheck aria-label="Protected environment" className="size-3.5" />
            )}
            {environment.name}
          </TabsTrigger>
        ))}
      </TabsList>
    </Tabs>
  );
}
