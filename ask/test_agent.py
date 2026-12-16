import unittest
from server import answer, SYSTEM


class Planner(unittest.TestCase):
    def test_http(self):
        from threading import Thread
        from unittest.mock import patch
        import json
        import server
        from urllib.request import Request, urlopen
        from http.server import ThreadingHTTPServer
        with ThreadingHTTPServer(('127.0.0.1',0),server.Handler) as http:
            host = '127.0.0.1:'+str(http.server_port)
            base = 'http://'+host
            plan = dict(metric='payment_success',period='total',by='method',month=2)
            with patch.multiple(server,HOST=host,MODEL='fake',KEY='test'),patch.object(server,'urlopen') as mock:
                mock.return_value.__enter__.return_value.read.return_value=json.dumps(
                    {'choices':[{'message':{'content':json.dumps(plan)}}]}).encode()
                thread=Thread(target=http.serve_forever,daemon=True)
                thread.start()
                try:
                    req=Request(base+'/ask',b'{"question":"$payment_success by method February"}',
                                headers={'Origin':base,'Content-Type':'application/json'})
                    with urlopen(req,timeout=5) as res:
                        data=json.load(res)
                    self.assertEqual([r['n'] for r in data['rows']],[441,299])
                    self.assertIn('Hotels assistant knowledge',mock.call_args.args[0].data.decode())
                    with urlopen(base+'/llm.html',timeout=5) as res:
                        self.assertIn(b'const liveMode=true',res.read())
                finally:
                    http.shutdown()
                    thread.join()
    def test_data(self):
        self.assertIn('mature profiles', SYSTEM)
        self.assertIn('booking_conversion', SYSTEM)
        result = answer('Konversi Februari', lambda _: dict(metric='booking_conversion',
                        period='total',by=None,month=2))
        self.assertEqual(result['rows'][0]['value'],722/1540)

    def test_reject(self):
        plan = dict(metric='payment_success', period='month', by='method', month=None)
        for change in [dict(month=4),dict(metric='orders'),dict(by='city'),dict(sql='select 1')]:
            with self.assertRaises(ValueError):
                answer('payment',lambda _: plan | change)
        with self.assertRaises(ValueError):
            answer('$booking_conversion',lambda _:plan)


if __name__=='__main__':
    unittest.main()

