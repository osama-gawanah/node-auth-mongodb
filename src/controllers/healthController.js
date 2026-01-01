const check = (req, res) => {
  res.json({ 
    status: 'OK', 
    message: 'Server is running correctly' 
  });
};

export default {
  check
};

