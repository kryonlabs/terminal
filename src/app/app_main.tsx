import { Main } from "app_desktop_host";

export function main(argc: s32, argv: NativeRef<NativePtr<s8>>): s32 {
    return Main(argc, argv);
}
