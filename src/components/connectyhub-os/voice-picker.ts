type Options = { token: string; key: string; appId: string };
type Selection = { action: string; docs?: { id: string }[] };
interface Builder {
  setOAuthToken(token: string): this;
  setDeveloperKey(key: string): this;
  setAppId(id: string): this;
  addView(view: string): this;
  setCallback(cb: (selection: Selection) => void): this;
  build(): { setVisible(show: boolean): void };
}
type GoogleWindow = Window & {
  gapi?: {
    load: (
      module: string,
      options: { callback: () => void; onerror: () => void },
    ) => void;
  };
  google?: { picker: { PickerBuilder: new () => Builder } };
};
export async function chooseDocument(
  { token, key, appId }: Options,
  onPick: (file: string) => void,
) {
  const win = window as GoogleWindow;
  if (!win.gapi)
    await new Promise<void>((resolve, reject) => {
      const script = document.createElement("script");
      script.onload = () => resolve();
      script.onerror = () => reject(Error("Google Picker indisponível."));
      script.src = "https://apis.google.com/js/api.js";
      document.head.appendChild(script);
    });
  if (!win.gapi) throw Error("Google Picker indisponível.");
  const api = win.gapi;
  await new Promise<void>((resolve, reject) =>
    api.load("picker", {
      callback: resolve,
      onerror: () => reject(Error("Falha ao abrir o Google Picker.")),
    }),
  );
  if (!win.google?.picker) throw Error("Seletor indisponível.");
  const picker = new win.google.picker.PickerBuilder()
    .setAppId(appId)
    .setDeveloperKey(key)
    .setOAuthToken(token)
    .addView("all")
    .setCallback((data) => {
      if (data.action === "picked" && data.docs?.[0]) onPick(data.docs[0].id);
    })
    .build();
  picker.setVisible(true);
}
