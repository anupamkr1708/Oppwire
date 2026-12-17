import { openOriginal } from '../app/actions';
import { Button } from '../ui';

export const EXTENSION_ZIP = 'https://github.com/chethanyadav456/Oppwire/releases/latest/download/oppwire-extension.zip';

export function ExtensionInstall() {
  return (
    <div className="stack stack--md">
      <ol className="body-sm">
        <li>Download the extension and unzip it to a folder you will keep.</li>
        <li>Open <span className="mono">{'chrome://extensions'}</span> and turn on Developer mode.</li>
        <li>Click Load unpacked and choose the unzipped folder.</li>
      </ol>
      <div className="rowflex"><Button size="sm" onClick={() => void openOriginal(EXTENSION_ZIP)}>Download extension</Button></div>
    </div>
  );
}
