"use client";

import { useEffect, useRef } from "react";
import {
  PhoneInput as InternationalPhoneInput,
  type CountryIso2,
  type PhoneInputRefType,
} from "react-international-phone";
import { EU_PHONE_PREFERRED_COUNTRIES } from "@/lib/constants/eu-countries";
import { cn } from "@/lib/utils";

export interface PhoneInputProps {
  id?: string;
  name?: string;
  value: string;
  onChange: (value: string) => void;
  onBlur?: () => void;
  countryCode?: string;
  disabled?: boolean;
  required?: boolean;
  className?: string;
}

export function PhoneInput({
  id,
  name,
  value,
  onChange,
  onBlur,
  countryCode,
  disabled,
  required,
  className,
}: PhoneInputProps) {
  const phoneRef = useRef<PhoneInputRefType>(null);

  useEffect(() => {
    const normalized = countryCode?.trim().toLowerCase();
    if (normalized && normalized.length === 2 && !value.trim()) {
      phoneRef.current?.setCountry(normalized as CountryIso2, {
        focusOnInput: false,
      });
    }
  }, [countryCode, value]);

  return (
    <InternationalPhoneInput
      ref={phoneRef}
      defaultCountry="fr"
      preferredCountries={EU_PHONE_PREFERRED_COUNTRIES as CountryIso2[]}
      value={value}
      onChange={(phone) => onChange(phone)}
      onBlur={onBlur}
      name={name}
      disabled={disabled}
      required={required}
      disableDialCodePrefill
      placeholder=""
      inputProps={{
        id,
        autoComplete: "tel",
        placeholder: "",
      }}
      className={cn("w-full", className)}
      inputClassName="!w-full !h-10 !text-sm !bg-card !text-foreground !border-input focus:!outline-none"
      countrySelectorStyleProps={{
        buttonClassName:
          "!h-10 !px-2.5 !bg-card !border-input hover:!bg-secondary",
        dropdownStyleProps: {
          className:
            "!z-50 !rounded-md !border !border-border !bg-popover !text-popover-foreground !shadow-lg",
        },
      }}
    />
  );
}
