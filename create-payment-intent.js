const stripe = require('stripe')(process.env.STRIPE_SECRET_KEY);

exports.handler = async (event) => {
  if (event.httpMethod !== 'POST') {
    return { statusCode: 405, body: 'Method Not Allowed' };
  }

  try {
    const { amount, package: pkg, customer } = JSON.parse(event.body);

    // Create Stripe Payment Intent
    const paymentIntent = await stripe.paymentIntents.create({
      amount,
      currency: 'usd',
      metadata: {
        package: pkg,
        customer_name: `${customer.first} ${customer.last}`,
        customer_email: customer.email,
        customer_phone: customer.phone || 'N/A',
        business_name: customer.business || 'N/A',
        project_description: customer.project.substring(0, 500),
      },
      receipt_email: customer.email,
      description: `ReVamp Studio – ${pkg} (50% deposit)`,
    });

    // Send notification email via Netlify's built-in or your email service
    // Using fetch to a simple email API (configure with your preferred service)
    // Example below uses EmailJS or you can swap for SendGrid/Mailgun
    const emailBody = `
NEW APPLICATION + DEPOSIT RECEIVED
===================================
Package:  ${pkg}
Deposit:  $${amount / 100}

CUSTOMER INFO
-------------
Name:     ${customer.first} ${customer.last}
Email:    ${customer.email}
Phone:    ${customer.phone || 'Not provided'}
Business: ${customer.business || 'Not provided'}

PROJECT DESCRIPTION
-------------------
${customer.project}

PAYMENT REFERENCE
-----------------
Payment Intent ID: ${paymentIntent.id}
Status: ${paymentIntent.status}
===================================
    `.trim();

    // Send email notification using fetch to an email API
    // Replace SENDGRID_API_KEY env var and update the 'to' email below
    if (process.env.SENDGRID_API_KEY) {
      await fetch('https://api.sendgrid.com/v3/mail/send', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${process.env.SENDGRID_API_KEY}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          personalizations: [{
            to: [{ email: 'hello@revampstudio.co' }], // YOUR email here
            subject: `🔔 New Deposit: ${customer.first} ${customer.last} – ${pkg}`,
          }],
          from: { email: 'hello@revampstudio.co', name: 'ReVamp Studio' },
          content: [{ type: 'text/plain', value: emailBody }],
        })
      });
    }

    return {
      statusCode: 200,
      headers: { 'Access-Control-Allow-Origin': '*' },
      body: JSON.stringify({ clientSecret: paymentIntent.client_secret }),
    };

  } catch (err) {
    console.error('Stripe error:', err);
    return {
      statusCode: 500,
      headers: { 'Access-Control-Allow-Origin': '*' },
      body: JSON.stringify({ error: err.message }),
    };
  }
};
