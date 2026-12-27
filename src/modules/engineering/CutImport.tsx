import { App, Button, Space } from 'antd';
import { type DB, type Row, by, refs, numeric, title, validate } from '../records/domain';
import { page } from '../../routers/routes';
import { type Action } from '../records/types';
export function CutImport({ db, act }: { db: DB; act: Action }) {
  const { message } = App.useApp();
  const fields = page('cut').fields;
  return (
    <Space wrap>
      <Button
        onClick={async () => {
          const { Workbook } = await import('exceljs');
          const book = new Workbook();
          book.addWorksheet('Chi tiết').addRow(fields);
          const a = document.createElement('a');
          a.href = URL.createObjectURL(new Blob([await book.xlsx.writeBuffer()]));
          a.download = 'orbit-cat.xlsx';
          a.click();
          setTimeout(() => URL.revokeObjectURL(a.href), 3000);
        }}
      >
        Tải mẫu Excel
      </Button>
      <label>
        Nhập .xlsx{' '}
        <input
          type="file"
          accept=".xlsx"
          onChange={async (e) => {
            const f = e.target.files?.[0];
            e.target.value = '';
            if (!f) return;
            try {
              if (f.size > 3000000) throw Error('Tối đa 3 MB');
              const { Workbook } = await import('exceljs');
              const book = new Workbook();
              await book.xlsx.load(await f.arrayBuffer());
              const sheet = book.worksheets[0],
                batch: Row[] = [];
              const headers = fields.map((x) => {
                let pos = 0;
                sheet.getRow(1).eachCell((c, n) => {
                  if (c.text.trim() === x) pos = n;
                });
                return pos;
              });
              sheet.eachRow((row, n) => {
                if (n === 1) return;
                const r: Row = { id: '', kind: 'cut' };
                fields.forEach((key, i) => {
                  const value = headers[i] ? row.getCell(headers[i]).text.trim() : '';
                  if (!value) return;
                  if (refs[key]) {
                    const matches = by(db, refs[key]).filter((x) => x[title] === value || x.id === value);
                    if (matches.length !== 1) throw Error('Dòng ' + n + ' · Kiểm tra ' + key);
                    r[key] = matches[0].id;
                  } else r[key] = numeric(key) ? Number(value) : value;
                });
                try {
                  validate(db, r);
                } catch (err) {
                  throw Error('Dòng ' + n + ' · ' + (err as Error).message);
                }
                batch.push(r);
              });
              if (batch.length) await act({ op: 'import', kind: 'cut', batch });
              else message.warning('Tệp chưa có chi tiết');
            } catch (err) {
              message.error((err as Error).message);
            }
          }}
        />
      </label>
    </Space>
  );
}
