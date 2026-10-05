"use client";

import { useState, type ComponentProps } from "react";
import { Eye, EyeOff } from "lucide-react";
import { useLanguage } from "@/components/language/language-provider";

export function PasswordInput({
  className = "field",
  disabled,
  style,
  ...props
}: Omit<ComponentProps<"input">, "type">) {
  const [visible, setVisible] = useState(false);
  const { localize } = useLanguage();
  return (
    <div className="relative">
      <input
        {...props}
        disabled={disabled}
        type={visible ? "text" : "password"}
        className={className}
        style={{ ...style, paddingInlineEnd: "3rem" }}
      />
      <button
        type="button"
        disabled={disabled}
        aria-label={localize(
          visible ? "common:hide_password" : "common:show_password",
        )}
        aria-pressed={visible}
        className="absolute end-0 top-1/2 flex min-h-11 w-11 -translate-y-1/2 items-center justify-center rounded-lg text-muted-foreground disabled:opacity-50"
        onMouseDown={(event) => event.preventDefault()}
        onClick={() => setVisible((current) => !current)}
      >
        {visible ? (
          <EyeOff size={20} aria-hidden="true" />
        ) : (
          <Eye size={20} aria-hidden="true" />
        )}
      </button>
    </div>
  );
}
