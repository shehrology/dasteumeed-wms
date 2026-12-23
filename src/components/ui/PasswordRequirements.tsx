import React from 'react';
import { CheckCircle2, XCircle } from 'lucide-react';

export interface PasswordPolicy {
  min_length: number;
  require_uppercase: boolean;
  require_number: boolean;
  require_special: boolean;
}

export const DEFAULT_PASSWORD_POLICY: PasswordPolicy = {
  min_length: 8,
  require_uppercase: true,
  require_number: true,
  require_special: true,
};

export interface PasswordRuleResult {
  key: string;
  label: string;
  passed: boolean;
}

export function normalizePasswordPolicy(raw?: any): PasswordPolicy {
  const val = raw && typeof raw === 'object' ? raw : {};
  return {
    min_length: Number(val.min_length) > 0 ? Number(val.min_length) : 8,
    require_uppercase: val.require_uppercase !== false,
    require_number: val.require_number !== false,
    require_special: val.require_special !== false,
  };
}

export function evaluatePasswordRules(
  password: string,
  policy: PasswordPolicy = DEFAULT_PASSWORD_POLICY
): PasswordRuleResult[] {
  const p = normalizePasswordPolicy(policy);
  const rules: PasswordRuleResult[] = [
    {
      key: 'length',
      label: `Minimum ${p.min_length} characters`,
      passed: password.length >= p.min_length,
    },
  ];
  if (p.require_uppercase) {
    rules.push({
      key: 'upper',
      label: 'At least one uppercase letter (A-Z)',
      passed: /[A-Z]/.test(password),
    });
  }
  if (p.require_number) {
    rules.push({
      key: 'number',
      label: 'At least one number (0-9)',
      passed: /\d/.test(password),
    });
  }
  if (p.require_special) {
    rules.push({
      key: 'special',
      label: 'At least one special character (!@#$%^&*)',
      passed: /[^A-Za-z0-9]/.test(password),
    });
  }
  return rules;
}

export function isPasswordStrong(
  password: string,
  policy: PasswordPolicy = DEFAULT_PASSWORD_POLICY
): boolean {
  return evaluatePasswordRules(password, policy).every((r) => r.passed);
}

export function PasswordRequirements({
  password,
  policy = DEFAULT_PASSWORD_POLICY,
}: {
  password: string;
  policy?: PasswordPolicy;
}) {
  const rules = evaluatePasswordRules(password, policy);
  return (
    <div className="rounded-lg border border-gray-200 bg-gray-50 p-3 space-y-1.5">
      <p className="text-xs font-semibold text-gray-700">Password Requirements</p>
      <ul className="space-y-1">
        {rules.map((rule) => (
          <li
            key={rule.key}
            className={`flex items-center gap-2 text-xs font-medium ${
              rule.passed ? 'text-green-700' : 'text-red-600'
            }`}
          >
            {rule.passed ? (
              <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
            ) : (
              <XCircle className="h-3.5 w-3.5 shrink-0" />
            )}
            <span>{rule.label}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
