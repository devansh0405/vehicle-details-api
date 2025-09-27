const http = require("http");
const url = require("url");
const axios = require("axios");
const cheerio = require("cheerio");

// 🔹 Mock database (demo)
const mockDB = {
  MH12DE1433: {
    "Registration No": "MH12DE1433",
    "Owner Name": "Ramesh Kumar",
    "Vehicle Class": "LMV",
    "Fuel Type": "Petrol",
    "Registration Date": "12-Jan-2016",
    "Chassis No": "MA1EZ12345",
    "Engine No": "EN98765PQ",
  },
  DL8CAF5031: {
    "Registration No": "DL8CAF5031",
    "Owner Name": "Anita Sharma",
    "Vehicle Class": "SUV",
    "Fuel Type": "Diesel",
    "Registration Date": "05-Aug-2018",
    "Chassis No": "DLCH987654",
    "Engine No": "ENGD123456",
  },
  KA01AB1111: {
    "Registration No": "KA01AB1111",
    "Owner Name": "Suresh Iyer",
    "Vehicle Class": "Motorcycle",
    "Fuel Type": "Petrol",
    "Registration Date": "22-Nov-2020",
    "Chassis No": "KA99887766",
    "Engine No": "MCENG445566",
  },
  E1206SH: {
    "Registration No": "E1206SH",
    "Owner Name": "Rohan Mehra",
    "Vehicle Class": "Hatchback",
    "Fuel Type": "Diesel",
    "Registration Date": "14-Feb-2021",
    "Chassis No": "MH47XZ11223344556",
    "Engine No": "ENGT9F334455",
  },
};

http
  .createServer(async function (req, res) {
    const q = url.parse(req.url, true).query;
    const regNo = (q.first || "") + (q.second || "");

    // 🔹 If regNo exists in mockDB → immediately return mock data
    if (mockDB[regNo]) {
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify(mockDB[regNo]));
      return;
    }

    // 🔹 Else try scraping
    let data = {
      "javax.faces.partial.ajax": "true",
      "javax.faces.source": "form_rcdl:j_idt32",
      "javax.faces.partial.execute": "@all",
      "javax.faces.partial.render":
        "form_rcdl:pnl_show form_rcdl:pg_show form_rcdl:rcdl_pnl",
      "form_rcdl:j_idt32": "form_rcdl:j_idt32",
      "form_rcdl": "form_rcdl",
      "form_rcdl:tf_reg_no1": q.first,
      "form_rcdl:tf_reg_no2": q.second,
    };

    try {
      const firstResp = await axios.post(
        "https://parivahan.gov.in/rcdlstatus/",
        null,
        { validateStatus: () => true }
      );

      const $ = cheerio.load(firstResp.data);
      const token = $('input[name="javax.faces.ViewState"]').val();
      const cookies = firstResp.headers["set-cookie"];
      data["javax.faces.ViewState"] = token;

      const secondResp = await axios.post(
        "https://parivahan.gov.in/rcdlstatus/",
        new URLSearchParams(data).toString(),
        {
          headers: {
            Cookie: cookies ? cookies.join("; ") : "",
            "Content-Type": "application/x-www-form-urlencoded",
          },
        }
      );

      const vehicleDetailsPage = cheerio.load(secondResp.data);
      let response = {};

      vehicleDetailsPage("table")
        .find("td")
        .each(function () {
          if (vehicleDetailsPage(this).children().length) {
            if (vehicleDetailsPage(this).children().hasClass("font-bold")) {
              response[vehicleDetailsPage(this).children().text()] =
                vehicleDetailsPage(this).next().children().length
                  ? vehicleDetailsPage(this)
                      .next()
                      .children()
                      .hasClass("font-bold")
                    ? ""
                    : vehicleDetailsPage(this).next().children().text()
                  : vehicleDetailsPage(this).next().text();
            }
          }
        });

      // 🔹 If scraping fails, return fallback
      if (Object.keys(response).length === 0) {
        response = { error: "Vehicle details not found. Try mock data." };
      }

      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify(response));
    } catch (err) {
      console.error("Error:", err.message);
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ error: "Vehicle details not found. Try mock data." }));
    }
  })
  .listen(8080, () => console.log("Server running on port 8080"));
