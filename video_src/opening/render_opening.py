import asyncio,base64,subprocess,os,sys
from playwright.async_api import async_playwright
SC=[(0,8),(8,12),(12,22.5),(22.5,26.5),(26.5,31.5),(31.5,46)]
only=[int(x) for x in sys.argv[1].split(',')] if len(sys.argv)>1 else range(len(SC))
OUT='scenes'; os.makedirs(OUT,exist_ok=True)
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox'])
        pg=await b.new_page(viewport={'width':1280,'height':720}); errs=[]
        pg.on('pageerror',lambda e:errs.append(str(e)))
        await pg.goto('http://127.0.0.1:8765/opening/opening.html'); await pg.wait_for_function('window.__ready===true',timeout=30000)
        for k in only:
            a,e=SC[k]; tmp=f'{OUT}/s{k}.tmp.mp4'
            ff=subprocess.Popen(['ffmpeg','-v','error','-y','-f','image2pipe','-framerate','30','-c:v','mjpeg','-i','-','-c:v','libx264','-preset','veryfast','-crf','18','-pix_fmt','yuv420p','-r','30',tmp],stdin=subprocess.PIPE)
            for i in range(round(a*30),round(e*30)):
                await pg.evaluate(f'draw({i/30})'); ff.stdin.write(base64.b64decode(await pg.evaluate('grab()')))
            ff.stdin.close(); rc=ff.wait()
            if rc==0: os.replace(tmp,f'{OUT}/s{k}.mp4'); print('scene',k,'ok',flush=True)
            else: print('scene',k,'FAILED',rc)
        print('errors',errs); await b.close()
asyncio.run(main())
