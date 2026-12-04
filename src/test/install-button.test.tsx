import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { InstallAppButton } from "@/components/site/InstallAppButton";

const mocks = vi.hoisted(() => ({ install: vi.fn(), dialog: vi.fn(), installed: false }));
vi.mock("@/lib/pwa", () => ({ useInstallApp: () => ({ installed: mocks.installed, install: mocks.install }) }));
vi.mock("@/components/site/InstallAppDialog", () => ({ InstallAppDialog: (props: { open: boolean }) => { mocks.dialog(props.open); return null; } }));

beforeEach(() => {
  vi.clearAllMocks();
  mocks.installed = false;
});
afterEach(cleanup);

describe("direct Install button", () => {
  it("calls the native installer on the first click, without opening instructions first", async () => {
    mocks.install.mockResolvedValue("accepted");
    render(<InstallAppButton />);
    fireEvent.click(screen.getByRole("button"));
    expect(mocks.install).toHaveBeenCalledOnce();
    await waitFor(() => expect(screen.getByRole("button")).not.toBeDisabled());
    expect(mocks.dialog.mock.calls.every(([open]) => open === false)).toBe(true);
  });
  it("leaves instructions closed when the reader cancels the browser prompt", async () => {
    mocks.install.mockResolvedValue("dismissed");
    render(<InstallAppButton />);
    fireEvent.click(screen.getByRole("button"));
    await waitFor(() => expect(screen.getByRole("button")).not.toBeDisabled());
    expect(mocks.install).toHaveBeenCalledOnce();
    expect(mocks.dialog.mock.calls.every(([open]) => open === false)).toBe(true);
  });
  it.each(["ios", "unavailable"])("shows necessary browser steps only when direct installation returns %s", async (result) => {
    mocks.install.mockResolvedValue(result);
    render(<InstallAppButton />);
    fireEvent.click(screen.getByRole("button"));
    await waitFor(() => expect(mocks.dialog).toHaveBeenLastCalledWith(true));
    expect(mocks.install).toHaveBeenCalledOnce();
  });
  it("does not offer installation when already installed", () => {
    mocks.installed = true;
    render(<InstallAppButton />);
    expect(screen.queryByRole("button")).toBeNull();
    expect(mocks.install).not.toHaveBeenCalled();
  });
});