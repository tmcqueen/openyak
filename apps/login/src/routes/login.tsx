import { createFileRoute } from "@tanstack/react-router";
import {
  Button,
  PasswordInput,
  Stack,
  TextInput,
  Anchor,
  UnstyledButton,
  Group,
  Avatar,
  Text,
} from "@mantine/core";
import { useForm } from "@mantine/form";
import { useState } from "react";
import { authClient } from "../lib/auth-client";
import { AuthCard } from "../components/AuthCard";

const PROJECTS_SITE_URL =
  import.meta.env.VITE_PROJECTS_SITE_URL || "http://localhost:3000";

interface LoginSearchParams {
  orgId?: string;
  returnUrl?: string;
}

interface LoginFormValues {
  email: string;
  password: string;
}

interface UserOrg {
  orgId: string;
  orgName: string;
  orgLogo: string | null;
}

function isAllowedRedirect(url: string): boolean {
  if (url.startsWith("/")) return true;
  try {
    const parsed = new URL(url);
    const allowed = new URL(PROJECTS_SITE_URL);
    return parsed.origin === allowed.origin;
  } catch {
    return false;
  }
}

export const Route = createFileRoute("/login")({
  validateSearch: (search: Record<string, unknown>): LoginSearchParams => ({
    orgId: typeof search.orgId === "string" ? search.orgId : undefined,
    returnUrl: typeof search.returnUrl === "string" ? search.returnUrl : undefined,
  }),
  component: LoginPage,
});

function LoginPage() {
  const { orgId, returnUrl } = Route.useSearch();
  const [orgs, setOrgs] = useState<UserOrg[] | null>(null);

  const form = useForm<LoginFormValues>({
    mode: "uncontrolled",
    initialValues: {
      email: "",
      password: "",
    },
    validate: {
      email: (value) =>
        /^\S+@\S+$/.test(value) ? null : "Invalid email address",
      password: (value) => (value.length < 1 ? "Password is required" : null),
    },
  });

  function redirectAfterLogin(selectedOrgId: string) {
    if (returnUrl && isAllowedRedirect(returnUrl)) {
      window.location.href = returnUrl;
    } else {
      window.location.href = `${PROJECTS_SITE_URL}/org/${selectedOrgId}`;
    }
  }

  const handleSubmit = async (values: LoginFormValues) => {
    try {
      await authClient.signIn.email({
        email: values.email,
        password: values.password,
      });

      // TODO: Fetch user's orgs via server function
      // const userOrgs = await getUserOrgs();
      const userOrgs: UserOrg[] = []; // Stub until org tables exist

      if (orgId) {
        // orgId in search params — skip picker, use directly
        // TODO: Set orgId claim in session via server function
        redirectAfterLogin(orgId);
      } else if (userOrgs.length === 1) {
        // Single org — auto-select
        // TODO: Set orgId claim in session via server function
        redirectAfterLogin(userOrgs[0].orgId);
      } else if (userOrgs.length > 1) {
        // Multiple orgs — show picker
        setOrgs(userOrgs);
      } else {
        // No orgs yet — go to projects site root
        const dest =
          returnUrl && isAllowedRedirect(returnUrl)
            ? returnUrl
            : PROJECTS_SITE_URL;
        window.location.href = dest;
      }
    } catch {
      form.setFieldError("password", "Invalid email or password");
    }
  };

  const handleOrgSelect = (selectedOrgId: string) => {
    // TODO: Set orgId claim in session via server function
    redirectAfterLogin(selectedOrgId);
  };

  if (orgs) {
    return (
      <AuthCard
        title="Select Organization"
        subtitle="Choose which org to sign into"
      >
        <Stack>
          {orgs.map((org) => (
            <UnstyledButton
              key={org.orgId}
              onClick={() => handleOrgSelect(org.orgId)}
              p="sm"
              style={{
                borderRadius: 8,
                border: "1px solid var(--mantine-color-gray-3)",
              }}
            >
              <Group>
                <Avatar src={org.orgLogo} radius="sm" />
                <Text fw={500}>{org.orgName}</Text>
              </Group>
            </UnstyledButton>
          ))}
        </Stack>
      </AuthCard>
    );
  }

  return (
    <AuthCard title="Welcome Back" subtitle="Sign in to your account">
      <form onSubmit={form.onSubmit(handleSubmit)}>
        <Stack>
          <TextInput
            label="Email"
            placeholder="your@email.com"
            required
            key={form.key("email")}
            {...form.getInputProps("email")}
          />
          <PasswordInput
            label="Password"
            placeholder="Your password"
            required
            key={form.key("password")}
            {...form.getInputProps("password")}
          />
          <Button type="submit" fullWidth mt="md">
            Sign In
          </Button>
          <Anchor component="a" href="/forgot-password" size="sm" ta="center">
            Forgot your password?
          </Anchor>
        </Stack>
      </form>
    </AuthCard>
  );
}
