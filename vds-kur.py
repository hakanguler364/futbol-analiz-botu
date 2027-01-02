#!/usr/bin/python3 -I
import os, subprocess as sp, shutil, tempfile, sys, fcntl, time
from pathlib import Path
S=Path('/var/lib/futbol-yayin')
A=Path('/opt/futbol-analiz-botu')
R=S/'repo.git'
U=Path('/etc/systemd/system')
remote='https://github.com/hakanguler364/futbol-analiz-botu.git'
base='e2c4d075d5a0ef5070105679a0415746ec7bc584'
names={'analysis-view.js','iddaa.html','index.html'}
unit='futbol-analiz.service'
def run(*cmd,**kw):
    return sp.check_output(cmd,**kw)
def git(*args):
    return run('git','--git-dir='+str(R),*args)
def check(ok,msg):
    if not ok: raise RuntimeError(msg)
def copy(src,dst):
    with tempfile.NamedTemporaryFile(dir=dst.parent,delete=False) as f:
        temp=Path(f.name)
    try:
        shutil.copy2(src,temp)
        st=src.stat()
        os.chown(temp,st.st_uid,st.st_gid)
        os.replace(temp,dst)
    finally:
        if temp.exists(): temp.unlink()
def active():
    run('systemctl','is-active','--quiet',unit)
def prop(k):
    return run('systemctl','show',unit,'-p',k,'--value').decode().strip()
def endpoint():
    pid=int(prop('MainPID'))
    check(pid>1,'Servis bulunamadi')
    env=Path('/proc',str(pid),'environ').read_bytes().split(b'\0')
    return int(next((x[5:] for x in env if x.startswith(b'PORT=')),b'8080'))
def probe(port):
    import http.client,json
    c=http.client.HTTPConnection('127.0.0.1',port,timeout=2)
    try:
        c.request('GET','/healthz')
        r=c.getresponse()
        check(r.status==200 and json.loads(r.read(2048)).get('ok') is True,'Saglik kontrolu')
    finally: c.close()
def restart(port):
    run('systemctl','restart',unit,timeout=40)
    for i in range(16):
        time.sleep(1)
        try:
            active()
            probe(port)
            time.sleep(1)
            probe(port)
            return
        except Exception: pass
    raise RuntimeError('Servis yanit vermedi')
def validate(p):
    src=p.read_text()
    check('function analysisView(' in src,'analysisView eksik')
    if shutil.which('node'):
        run('node','--check',p,timeout=10)
    else:
        pid=int(prop('MainPID'))
        arg=Path('/proc',str(pid),'cmdline').read_bytes().split(b'\0')[0].decode()
        py=Path(arg)
        check(py.is_absolute() and py.name.startswith('python') and py.resolve().parent in (Path('/usr/bin'),Path('/usr/local/bin')),'Node veya Python gerekli')
        run('runuser','-u','nobody','--',str(py),'-I','-c','import sys, quickjs; c=quickjs.Context(); c.set_memory_limit(32000000); c.set_time_limit(2); c.eval(sys.stdin.read()); assert c.eval("typeof analysisView")== "function"',input=src.encode(),cwd='/',timeout=8)
def sync(install):
    if not R.exists(): run('git','init','-q','--bare',R)
    git('fetch','-q','--no-tags',remote,'refs/heads/vds-yayin')
    new=git('rev-parse','FETCH_HEAD').decode().strip()
    state=S/'last'
    old=state.read_text().strip() if state.exists() else base
    git('merge-base','--is-ancestor',old,new)
    if new==old: return
    tag=git('log','-1','--format=%s',new).decode().strip()
    files=set(git('diff','--name-only','--no-renames',old,new).decode().splitlines())-{'vds-kur.py'}
    if files:
        check(not install,'Kurulum sirasinda yayin beklenmiyor')
        if not tag.startswith('[vds] '): return
        check(files<=names,'Kapsam disi dosya')
        active()
        backup=Path(tempfile.mkdtemp(dir=S,prefix='yedek-'))
        with tempfile.TemporaryDirectory(dir=S) as d:
            for n in files:
                src=A/n
                check(src.is_file() and not src.is_symlink(),'Dosya uygun degil')
                check(git('ls-tree',new,'--',n).startswith(b'100644 blob '),'Gecersiz hedef')
                copy(src,backup/n)
                copy(src,Path(d)/n)
            patch=git('diff','--no-ext-diff','--no-renames',old,new,'--',*sorted(files))
            run('git','apply','--no-index','--whitespace=nowarn','-',cwd=d,input=patch)
            for n in files:
                p=Path(d)/n
                check(p.is_file() and not p.is_symlink() and 0<p.stat().st_size<4000000,'Gecersiz dosya')
                p.read_text()
                if n.endswith('.js'): validate(p)
                check((A/n).read_bytes()==(backup/n).read_bytes(),'Yerel degisiklik')
            if (S/'failed').exists() and (S/'failed').read_text()==new: return
            port=endpoint()
            probe(port)
            try:
                for n in files: copy(Path(d)/n,A/n)
                restart(port)
            except BaseException:
                (S/'failed').write_text(new)
                for n in files: copy(backup/n,A/n)
                restart(port)
                raise
    tmp=S/'last.tmp'
    tmp.write_text(new)
    tmp.replace(state)
    print('OK',new,sorted(files))
service="""[Unit]
Description=Futbol tahmin ve arayuz yayini
After=network-online.target
[Service]
Type=oneshot
Environment=GIT_TERMINAL_PROMPT=0
ExecStart=/usr/bin/python3 -I /var/lib/futbol-yayin/update.py
ProtectSystem=strict
ReadWritePaths=/var/lib/futbol-yayin /opt/futbol-analiz-botu
ProtectHome=true
PrivateTmp=true
NoNewPrivileges=true
TimeoutStartSec=300
"""
timer="""[Unit]
Description=Futbol yayin kontrolu
[Timer]
OnActiveSec=1min
OnUnitInactiveSec=3min
[Install]
WantedBy=timers.target
"""
def main():
    os.umask(0o077)
    S.mkdir(mode=0o700,exist_ok=True)
    lock=open(S/'lock','a')
    fcntl.flock(lock,fcntl.LOCK_EX|fcntl.LOCK_NB)
    install=sys.argv[1:]==['kur']
    if install:
        active()
        check(A.is_dir() and not A.is_symlink(),'Dizin yok')
    sync(install)
    if install:
        probe(endpoint())
        validate(A/'analysis-view.js')
        target=S/'update.py'
        if target.exists(): copy(target,S/'onceki.py')
        copy(Path(__file__),target)
        for ext,data in [('service',service),('timer',timer)]:
            p=U/('futbol-yayin.'+ext)
            p.write_text(data)
            p.chmod(0o644)
        run('systemctl','daemon-reload')
        run('systemctl','enable','--now','futbol-yayin.timer')
        run('systemctl','is-active','--quiet','futbol-yayin.timer')
        print('TAHMIN YAYINI AKTIF')
if __name__=='__main__': main()
