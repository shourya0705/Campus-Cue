"""Optional utility for printed QR cards. Requires reportlab. Does not upload data."""
import csv, argparse
from pathlib import Path
from urllib.parse import urlsplit, urlencode
from reportlab.pdfgen.canvas import Canvas
from reportlab.lib.pagesizes import A4
from reportlab.graphics.barcode import qr
from reportlab.graphics.shapes import Drawing
from reportlab.graphics import renderPDF

def main():
    parser = argparse.ArgumentParser(description='Make a sheet of location QR codes for your own hosted app.')
    parser.add_argument('base',help='Public or campus-accessible HTTPS URL of index.html, without query or fragment')
    parser.add_argument('--out',default='checkpoints.pdf')
    args = parser.parse_args()
    url=urlsplit(args.base)
    if (url.scheme!='https' or not url.hostname or url.query or url.fragment or url.username or url.password or url.hostname in ('localhost','127.0.0.1','::1')):
        parser.error('Use a reachable HTTPS URL without query parameters or a fragment.')
    root=Path(__file__).resolve().parents[1]
    with (root/'data'/'places.csv').open(encoding='utf-8-sig',newline='') as f:
        places=list(csv.DictReader(f))
    out=Path(args.out)
    if out.exists():
        parser.error('Choose a new --out filename or move the existing file.')
    c=Canvas(str(out),pagesize=A4)
    c.setTitle('CampusCue | Starting points')
    for index,place in enumerate(places):
        slot=index%6
        if index and not slot: c.showPage()
        x,y=26+275*(slot%2),565-265*(slot//2)
        c.setStrokeColorRGB(.7,.79,.77)
        c.roundRect(x,y,264,250,10)
        c.setFillColorRGB(.05,.22,.23)
        title=place['name'].replace('’', chr(39))+'   '+['G','F1','F2','F3'][int(place['floor'])]
        c.setFont('Helvetica-Bold',min(17,231*1000/max(1,c.stringWidth(title,'Helvetica-Bold',1000))))
        c.drawCentredString(x+132,y+216,title)
        link=args.base+'?'+urlencode({'from':place['id']})
        code=qr.QrCodeWidget(link,barLevel='M',barBorder=4)
        l,b,r,t=code.getBounds()
        size=156
        d=Drawing(size,size,transform=[size/(r-l),0,0,size/(t-b),0,0])
        d.add(code)
        renderPDF.draw(d,c,x+54,y+53)
        c.setFont('Helvetica-Bold',12)
        c.drawCentredString(x+132,y+35,'Scan to start here')
        c.setFont('Helvetica',9)
        c.drawCentredString(x+132,y+17,(url.hostname or 'MITS   /   AI Building')+'   /   '+place['id'])
        c.linkURL(link,(x+54,y+53,x+210,y+209),relative=0)
    c.save()
    print(f'Generated {len(places)} checkpoint cards in {out}. Test on site before printing.')
if __name__=='__main__':
    main()
