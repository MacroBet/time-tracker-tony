import { FieldMark } from "../components/FieldMark";

export default function Loading() {
  return (
    <main className="min-h-dvh bg-[#f3f5ef] text-[#17372c]">
      <div
        aria-hidden="true"
        className="fixed inset-y-0 left-0 hidden w-[72px] justify-center bg-[#112e29] pt-5 text-[#daf49e] lg:flex"
      >
        <FieldMark className="size-8" />
      </div>
      <div className="lg:ml-[72px]">
        <div className="flex min-h-[68px] items-center gap-2 border-b bg-white px-4 font-semibold sm:px-7">
          <FieldMark className="size-6 lg:hidden" />
          FieldTrack
        </div>
        <div className="mx-auto max-w-[1440px] px-4 py-8 sm:px-7">
          <p role="status" className="text-xl font-semibold tracking-tight">
            Opening workspace…
          </p>
          <div
            aria-hidden="true"
            className="mt-5 grid gap-2 motion-safe:animate-pulse"
          >
            <div className="h-2 w-28 rounded-sm bg-[#c4d2c2]" />
            <div className="mt-3 h-24 rounded-md border border-[#d4dfd1] bg-[#e6ede1] sm:h-32" />
            <div className="h-11 border-y border-[#d4dfd1] bg-[#f9fbf5]" />
          </div>
        </div>
      </div>
    </main>
  );
}
