import React from 'react';
import { CheckCircle2, XCircle } from 'lucide-react';

export interface PasswordRuleResult {
  key: string;
  label: string;
  passed: boolean;
}

export function evaluatePasswordRules(password: string): PasswordRuleResult[] {
  return [
    { key: 'length', label: 'Minimum 8 characters', passed: password.length >= 8 },
    { key: 'upper', label: 'At least one uppercase letter (A-Z)', passed: /[A-Z]/.test(password) },
    { key: 'number', label: 'At least one number (0-9)', passed: /\d/.test(password) },
    { key: 'special', label: 'At least one special character (!@#$%^&*)', passed: /[^A-Za-z0-9]/.test(password) },
  ];
}

export function isPasswordStrong(password: string): boolean {
  return evaluatePasswordRules(password).every((r) => r.passed);
}

export function PasswordRequirements({ password }: { password: string }) {
  const rules = evaluatePasswordRules(password);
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