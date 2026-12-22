"""Build a read-only, fixed-width index of active establishment contacts from RFB."""
import argparse
import concurrent.futures
import csv
import fcntl
import hashlib
import io
import os
from pathlib import Path
import re
import shutil
import subprocess
import time
import zipfile
from urllib.request import Request, urlopen

ROOT = 'https://arquivos.receitafederal.gov.br/public.php/dav/files/YggdBLfdninEJX9'
WIDTH = 31  # SHA-256 prefix (16 ASCII) + CNPJ (14) + LF


def rows(stream):
    for row in csv.reader(stream, delimiter=';'):
        if len(row) != 30 or row[5] != '02':
            continue
        cnpj = ''.join(row[:3]).strip().upper()
        if not re.fullmatch('[0-9A-Z]{12}[0-9]{2}', cnpj):
            continue
        for pos in (21, 23):
            phone = row[pos].strip() + row[pos + 1].strip()
            if re.fullmatch('[1-9]{2}(?:[2-9][0-9]{7}|9[0-9]{8})', phone):
                digest = hashlib.sha256(phone.encode()).hexdigest()[:16]
                yield (digest + cnpj + '\n').encode()


def process(work, month, part, mirror):
    name = f'Estabelecimentos{part}.zip'
    archive = work / name
    dest = work / f'{part}.idx'
    tmp = work / f'{part}.tmp'
    if dest.exists():
        return dest
    for attempt in range(3):
        try:
            print(f'{month} {part} download', flush=True)
            url = f'{ROOT}/{month}/{name}'
            with urlopen(Request(url, headers={'Range': 'bytes=0-0'}), timeout=60) as response:
                size = int(response.headers['Content-Range'].split('/')[-1])
            if mirror:
                url = f'https://dados-abertos-rf-cnpj.casadosdados.com.br/arquivos/{mirror}/{name}'
            if not archive.exists() or archive.stat().st_size < size:
                subprocess.run(['curl', '-fsS', '--proto', '=https', '--retry', '3',
                                '--connect-timeout', '30', '--max-time', '7200',
                                '-C', '-', '-o', archive, url], check=True)
            if archive.stat().st_size != size:
                raise ValueError('size differs from Receita Federal')
            print(f'{part} extracting {archive.stat().st_size}', flush=True)
            with zipfile.ZipFile(archive) as z, tmp.open('wb') as output:
                member, = z.infolist()
                if member.file_size > 30_000_000_000:
                    raise ValueError('unexpected uncompressed size')
                with z.open(member) as binary:
                    output.writelines(rows(io.TextIOWrapper(binary, encoding='latin1', newline='')))
            if tmp.stat().st_size < WIDTH * 100_000 or tmp.stat().st_size % WIDTH:
                raise ValueError('incomplete data or changed format')
            tmp.replace(dest)
            archive.unlink()
            print(f'{part} records {dest.stat().st_size // WIDTH}', flush=True)
            return dest
        except (subprocess.CalledProcessError, zipfile.BadZipFile, EOFError, OSError) as error:
            if isinstance(error, (zipfile.BadZipFile, EOFError)):
                archive.unlink(missing_ok=True)
            if attempt == 2:
                raise
            time.sleep(10)


def build(root, month, mirror):
    os.umask(0o077)
    root.mkdir(parents=True, exist_ok=True)
    with (root / 'update.lock').open('a') as lock:
        fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
        work = root / month
        work.mkdir(exist_ok=True)
        if shutil.disk_usage(work).free < 12 * 1024**3:
            raise RuntimeError('insufficient free space')
        with concurrent.futures.ThreadPoolExecutor(2) as pool:
            parts = list(pool.map(lambda i: process(work, month, i, mirror), range(10)))
        path = work / 'ready'
        with path.open('wb') as output:
            output.write((month + '\n').encode())
            subprocess.run(['sort', '-u', '--parallel=1', '-S', '192M', '-T', work, *parts],
                           env={**os.environ, 'LC_ALL': 'C'}, stdout=output, check=True)
        size = path.stat().st_size - 8
        if size % WIDTH or size < WIDTH * 10_000_000:
            raise ValueError('incomplete index')
        published = root / 'published'
        published.mkdir(exist_ok=True)
        published.chmod(0o755)
        path.chmod(0o444)
        path.replace(published / 'phones.idx')
        for part in parts:
            part.unlink()
        print(f'published {month} {size // WIDTH}', flush=True)


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('month')
    parser.add_argument('--root', type=Path, default=Path('/opt/connectyhub/company-phones'))
    parser.add_argument('--mirror-date', help='YYYY-MM-DD of corresponding Casa dos Dados mirror')
    opts = parser.parse_args()
    if not re.fullmatch(r'20\d\d-(0[1-9]|1[0-2])', opts.month):
        parser.error('expected YYYY-MM')
    if opts.mirror_date and not re.fullmatch(opts.month + r'-\d\d', opts.mirror_date):
        parser.error('mirror month differs')
    build(opts.root, opts.month, opts.mirror_date)
